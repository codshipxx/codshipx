<?php

namespace App\Http\Controllers\Seller;

use App\Http\Controllers\Controller;
use App\Models\CourierWebhookEvent;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\OrderStatusLog;
use App\Models\Product;
use App\Services\CourierService;
use App\Services\CreditService;
use App\Services\FardarStatusSyncService;
use App\Services\SmsService;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Database\QueryException;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Collection;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Validation\ValidationException;

class OrderController extends Controller
{
    public function __construct(
        private CreditService $creditService,
        private CourierService $courierService,
        private SmsService $smsService
    ) {}

    public function index(Request $request): JsonResponse
    {
        $seller = $request->user();
        $globalQuery = trim((string) $request->input('q', $request->input('global_query', $request->input('search', ''))));
        $query  = $this->sellerOrdersForUi((int) $seller->id, $globalQuery !== '')->with(['waybill', 'items']);
        $dispatchHistoryMode = in_array(
            strtolower(trim((string) $request->input('dispatch_history', ''))),
            ['1', 'true', 'yes', 'on'],
            true
        );
        $preferMirrorActivity = !in_array(
            strtolower(trim((string) $request->input('prefer_mirror_activity', '1'))),
            ['0', 'false', 'no', 'off'],
            true
        );

        $rawBuckets = $request->input('raw_bucket');
        if (empty($rawBuckets)) {
            $rawBuckets = $request->input('raw_bucket[]');
        }
        if (!empty($rawBuckets)) {
            $rawBuckets = is_array($rawBuckets) ? $rawBuckets : [$rawBuckets];
            $rawBuckets = array_values(array_filter(array_map(
                static fn ($bucket) => strtolower(trim((string) $bucket)),
                $rawBuckets
            )));

            if (!empty($rawBuckets)) {
                $query->whereIn('courier_raw_status_bucket', $rawBuckets);
            }
        }

        $hasWaybill = strtolower(trim((string) $request->input('has_waybill', '')));
        if (in_array($hasWaybill, ['1', 'true', 'yes', 'on'], true)) {
            $query->where(function ($q) {
                $q->whereNotNull('waybill_number')
                    ->where('waybill_number', '!=', '');
            });
        }

        // Handle status[] array from axios paramsSerializer
        $statuses = $request->input('status');
        if (empty($statuses)) {
            $statuses = $request->input('status[]');
        }
        if (!empty($statuses)) {
            $statuses = is_array($statuses) ? $statuses : [$statuses];
            $statuses = array_filter($statuses);
            if (!empty($statuses)) {
                // Always use scopeByStatus so both base and extended courier statuses are supported.
                $query->where(function ($q) use ($statuses) {
                    foreach ($statuses as $i => $s) {
                        $q->byStatus((string) $s, $i > 0);
                    }
                });
            }
        } elseif ($dispatchHistoryMode) {
            // Dispatched history mode: list all orders that were dispatched,
            // even if current status has progressed (delivered/returned/etc).
            $query->whereNotNull('dispatched_at');
        }

        if ($globalQuery !== '') {
            $query->where(function ($q) use ($globalQuery) {
                $like = '%' . $globalQuery . '%';
                $q->where('waybill_number', 'like', $like)
                    ->orWhere('courier_waybill_id', 'like', $like)
                    ->orWhereHas('waybill', function ($waybillQuery) use ($like) {
                        $waybillQuery->where('waybill_number', 'like', $like)
                            ->orWhere('barcode', 'like', $like);
                    })
                    ->orWhere('order_number', 'like', $like)
                    ->orWhere('customer_name', 'like', $like)
                    ->orWhere('customer_phone', 'like', $like)
                    ->orWhere('customer_phone_2', 'like', $like)
                    ->orWhere('customer_alt_phone', 'like', $like)
                    ->orWhere('customer_address', 'like', $like)
                    ->orWhere('product_description', 'like', $like);
            });
        }

        $normalised = array_values(array_filter(array_map(static fn ($s) => strtolower(trim((string) $s)), $statuses ?? [])));
        $isSingleDelivered = count($normalised) === 1 && $normalised[0] === 'delivered';
        $isSingleReturned = count($normalised) === 1 && $normalised[0] === 'returned';
        $isSingleProcessing = count($normalised) === 1 && $normalised[0] === 'processing';
        $isSingleDispatched = count($normalised) === 1 && $normalised[0] === 'dispatched';
        $transitStatuses = ['processing', 'dispatched', 'in_transit', 'out_for_delivery'];
        $isTransitOnly = !empty($normalised) && empty(array_diff($normalised, $transitStatuses));

        $mirrorActivityExpr = 'COALESCE(courier_raw_status_at, delivered_at, returned_at, dispatched_at, created_at)';
        $fromDate = trim((string) $request->input('date_from', $request->input('from_date', '')));
        $toDate = trim((string) $request->input('date_to', $request->input('to_date', '')));
        $dateActivity = trim((string) $request->input('date_activity', ''));

        // If only one side is provided, use exact same-day range.
        if ($dateActivity === '') {
            if ($fromDate !== '' && $toDate === '') {
                $toDate = $fromDate;
            }
            if ($toDate !== '' && $fromDate === '') {
                $fromDate = $toDate;
            }
        }

        // Optional server-side date filter by activity timestamp.
        if ($dateActivity !== '') {
            if ($dispatchHistoryMode) {
                $query->whereDate('dispatched_at', $dateActivity);
            } elseif ($preferMirrorActivity) {
                $query->whereDate(DB::raw($mirrorActivityExpr), $dateActivity);
            } elseif ($isSingleDelivered) {
                $query->whereDate('delivered_at', $dateActivity);
            } elseif ($isSingleReturned) {
                $query->whereDate('returned_at', $dateActivity);
            } elseif ($isSingleProcessing) {
                // Processing is closest to Fardar's "status changed" behavior.
                $query->whereDate(DB::raw('COALESCE(updated_at, created_at)'), $dateActivity);
            } elseif ($isSingleDispatched) {
                $query->whereDate(DB::raw('COALESCE(dispatched_at, updated_at)'), $dateActivity);
            } elseif ($isTransitOnly) {
                // Use real dispatch activity date for transit lists; updated_at gets touched by sync/recovery jobs.
                $query->whereDate(DB::raw('COALESCE(dispatched_at, created_at)'), $dateActivity);
            } else {
                $query->whereDate(DB::raw('COALESCE(delivered_at, returned_at, dispatched_at, created_at)'), $dateActivity);
            }
        } elseif ($fromDate !== '' || $toDate !== '') {
            $rangeExpr = $dispatchHistoryMode
                ? 'dispatched_at'
                : ($preferMirrorActivity
                ? $mirrorActivityExpr
                : 'COALESCE(delivered_at, returned_at, dispatched_at, created_at)');

            if ($fromDate !== '') {
                $query->whereDate(DB::raw($rangeExpr), '>=', $fromDate);
            }
            if ($toDate !== '') {
                $query->whereDate(DB::raw($rangeExpr), '<=', $toDate);
            }
        }

        // Sort by activity timestamp so "today" pages surface correctly even for old created_at rows.
        // Add deterministic id tiebreaker to keep pagination stable between page boundaries.
        if ($dispatchHistoryMode) {
            $query->orderByRaw('COALESCE(dispatched_at, created_at) DESC');
        } elseif ($preferMirrorActivity) {
            $query->orderByRaw($mirrorActivityExpr . ' DESC');
        } elseif ($isSingleDelivered) {
            $query->orderBy('delivered_at', 'desc');
        } elseif ($isSingleReturned) {
            $query->orderBy('returned_at', 'desc');
        } elseif ($isSingleProcessing) {
            $query->orderByRaw('COALESCE(updated_at, created_at) DESC');
        } elseif ($isSingleDispatched) {
            $query->orderByRaw('COALESCE(dispatched_at, updated_at) DESC');
        } elseif ($isTransitOnly) {
            $query->orderByRaw('COALESCE(dispatched_at, created_at) DESC');
        } else {
            $query->orderByRaw('COALESCE(delivered_at, returned_at, dispatched_at, created_at) DESC');
        }
        $query->orderByDesc('id');

        $perPage = (int) $request->input('per_page', 0);
        if ($perPage > 0) {
            $orders = $query->paginate($perPage);
            return response()->json($orders);
        }

        $orders = $query->get();
        return response()->json(['data' => $orders]);
    }

    public function store(Request $request): JsonResponse
    {
        $seller = $request->user();

        // Decode items from JSON string (sent via FormData with file upload)
        if ($request->has('items') && is_string($request->input('items'))) {
            $decoded = json_decode($request->input('items'), true);
            if (is_array($decoded)) {
                $request->merge(['items' => $decoded]);
            }
        }

        $data = $request->validate([
            'order_number'          => ['nullable', 'string', 'max:50'],
            'customer_name'         => 'required|string|max:255',
            'customer_phone'        => 'required|string|max:15',
            'customer_address'      => 'required|string',
            'customer_city'         => 'nullable|string|max:255',
            'customer_district'     => 'required|string|max:255',
            'product_name'          => 'required|string|max:255',
            'quantity'              => 'required|integer|min:1',
            'cod_amount'            => 'required|numeric',
            'delivery_charge'       => 'required|numeric',
            'payment_type'          => 'required|in:cod,discount_cod,discounted_cod,prepaid,free',
            'customer_alt_phone'    => 'nullable|string|max:15',
            'customer_phone_2'      => 'nullable|string|max:15',
            'customer_postal_code'  => 'nullable|string|max:255',
            'product_description'   => 'nullable|string',
            'return_charges'        => 'nullable|numeric',
            'weight'                => 'nullable|numeric',
            'deliver_id'            => 'nullable|string|max:255',
            'dispatch_remarks'      => 'nullable|string',
            'deliver_name'          => 'nullable|string|max:200',
            'lead_source'           => 'nullable|string|max:100',
            'seller_note'           => 'nullable|string',
            'declared_value'        => 'nullable|numeric',
            'special_instructions'  => 'nullable|string|max:255',
            'courier_waybill_id'    => 'nullable|string|max:255',
            'courier_tracking_url'  => 'nullable|string|max:255',
            'courier_name'          => 'nullable|string|max:255',
            'order_status_extended' => 'nullable|string|max:30',
            'is_fake'               => 'nullable|boolean',
            'is_draft'              => 'nullable|boolean',
            'is_bulk'               => 'nullable|boolean',
            'admin_note'            => 'nullable|string',
            'dispatched_at'         => 'nullable|date',
            'delivered_at'          => 'nullable|date',
            'returned_at'           => 'nullable|date',
            'exchange_at'           => 'nullable|date',
            'discount_cod_remark'   => 'nullable|string|max:500',
            'payment_slip'          => 'nullable|file|mimes:jpg,jpeg,png,pdf|max:4096',
            'items'                 => 'nullable',
            'items.*.product_id'    => 'nullable|integer',
            'items.*.item_code'     => 'nullable|string|max:50',
            'items.*.description'   => 'nullable|string|max:500',
            'items.*.quantity'      => 'nullable|integer|min:1',
            'items.*.selling_price' => 'nullable|numeric|min:0',
        ]);

        if (($data['payment_type'] ?? '') === 'discount_cod') {
            $data['payment_type'] = 'discounted_cod';
        }

        // Keep deliver_id and deliver_name aligned so seller-selected courier
        // appears consistently across all screens.
        if (!empty($data['deliver_id']) && empty($data['deliver_name'])) {
            $data['deliver_name'] = $data['deliver_id'];
        }
        if (!empty($data['deliver_name']) && empty($data['deliver_id'])) {
            $data['deliver_id'] = $data['deliver_name'];
        }

        if (!empty($data['customer_phone_2']) && empty($data['customer_alt_phone'])) {
            $data['customer_alt_phone'] = $data['customer_phone_2'];
        }

        // Determine draft status before transaction
        $isDraft = isset($data['is_draft']) ? (bool) $data['is_draft'] : false;

        // Check and deduct credit for non-draft orders BEFORE creating the order
        if (!$isDraft) {
            if (!$this->creditService->hasSufficientCredits($seller)) {
                return response()->json(['message' => 'Insufficient credits. Please purchase more credits.'], 422);
            }
        }

        [$order, $isDraft] = DB::transaction(function () use ($seller, $data, $request, $isDraft) {
            if (!isset($data['return_charges']) || $data['return_charges'] === null) {
                $data['return_charges'] = 0;
            }
            // customer_city is NOT NULL in DB — default to empty string
            if (empty($data['customer_city'])) {
                $data['customer_city'] = '';
            }

            if ($request->payment_type === 'discounted_cod' && $request->hasFile('payment_slip')) {
                $file = $request->file('payment_slip');
                $path = $file->store('payment_slips', 'public');
                $data['payment_slip_path'] = $path;
            }

            if ($request->payment_type === 'discounted_cod' && $request->filled('discount_cod_remark')) {
                $data['discount_cod_remark'] = $request->input('discount_cod_remark');
            }

            // Extract items — handle both JSON array and JSON-stringified string (FormData)
            $itemsData = [];
            $rawItems = $data['items'] ?? $request->input('items');
            if (is_string($rawItems)) {
                $rawItems = json_decode($rawItems, true);
            }
            if (is_array($rawItems)) {
                $itemsData = $rawItems;
            }
            unset($data['items']);

            $orderPayload = array_merge($data, [
                'seller_id'    => $seller->id,
                'order_number' => $data['order_number'] ?? Order::generateOrderNumber(),
                'status' => $data['status'] ?? 'pending',
                'waybill_number' => null,
                'courier_waybill_id' => null,
                'courier_tracking_url' => null,
                'courier_name' => null,
                'dispatched_at' => null,
            ]);

            $attempts = 0;
            while (true) {
                try {
                    $order = Order::create($orderPayload);
                    break;
                } catch (QueryException $e) {
                    $attempts++;
                    if ($attempts >= 5 || !$this->isDuplicateOrderNumberException($e)) {
                        throw $e;
                    }

                    // Regenerate order number on collision.
                    $orderPayload['order_number'] = Order::generateOrderNumber(true);
                    usleep(random_int(10000, 50000));
                }
            }

            OrderStatusLog::create([
                'order_id'    => $order->id,
                'from_status' => null,
                'to_status'   => (string) ($order->status ?: 'pending'),
                'note'        => $isDraft ? 'Order saved as draft by seller' : 'Order created by seller',
                'changed_by'  => $seller->id,
                'source'      => 'seller',
            ]);

            // Deduct 1 credit for non-draft orders
            if (!$isDraft) {
                $this->creditService->deductForOrder($seller, $order->order_number);
            }

            $requestedByProduct = collect($itemsData)
                ->filter(fn($item) => !empty($item['product_id']))
                ->groupBy(fn($item) => (int) $item['product_id'])
                ->map(fn($rows) => (int) collect($rows)->sum(fn($row) => (int) ($row['quantity'] ?? 1)));

            $lockedProducts = collect();
            if (!$isDraft && $requestedByProduct->isNotEmpty()) {
                $lockedProducts = Product::where('seller_id', $seller->id)
                    ->whereIn('id', $requestedByProduct->keys()->all())
                    ->lockForUpdate()
                    ->get()
                    ->keyBy('id');

                foreach ($requestedByProduct as $productId => $requestedQty) {
                    $product = $lockedProducts->get((int) $productId);
                    if (!$product) {
                        throw ValidationException::withMessages([
                            'items' => ['One selected product no longer exists. Please reselect item lines.'],
                        ]);
                    }

                    if ((int) $product->quantity < (int) $requestedQty) {
                        throw ValidationException::withMessages([
                            'items' => ["Insufficient stock for {$product->name}. Available: {$product->quantity}, requested: {$requestedQty}."],
                        ]);
                    }
                }
            }

            // Save order items + deduct product inventory
            foreach ($itemsData as $item) {
                $qty   = (int) ($item['quantity'] ?? 1);
                $price = (float) ($item['selling_price'] ?? 0);
                OrderItem::create([
                    'order_id'      => $order->id,
                    'product_id'    => $item['product_id'] ?? null,
                    'item_code'     => $item['item_code'] ?? null,
                    'description'   => $item['description'] ?? null,
                    'quantity'      => $qty,
                    'selling_price' => $price,
                    'total'         => $qty * $price,
                ]);

                if (!empty($item['product_id']) && !$isDraft) {
                    /** @var Product|null $product */
                    $product = $lockedProducts->get((int) $item['product_id']);
                    if (!$product) {
                        throw ValidationException::withMessages([
                            'items' => ['One selected product no longer exists. Please reselect item lines.'],
                        ]);
                    }

                    $product->decrement('quantity', $qty);
                    $product->quantity = max(0, (int) $product->quantity - $qty);
                }
            }

            return [$order->load(['waybill', 'items']), $isDraft];
        });

        return response()->json([
            'message' => $isDraft ? 'Order saved as draft.' : 'Order created successfully.',
            'order'   => $order,
        ], 201);
    }

    private function generateShortOrderNumber(int $attempts = 20): string
    {
        for ($i = 0; $i < $attempts; $i++) {
            $candidate = str_pad((string) random_int(0, 99999), 5, '0', STR_PAD_LEFT);
            if (!Order::where('order_number', $candidate)->exists()) {
                return $candidate;
            }
        }

        return Order::generateOrderNumber(true);
    }

    public function show(Request $request, int $id): JsonResponse
    {
        $order = Order::forSeller($request->user()->id)
            ->with(['waybill', 'statusLogs', 'items'])
            ->findOrFail($id);

        return response()->json($order);
    }

    public function webhookEvents(Request $request, int $id): JsonResponse
    {
        $order = Order::forSeller($request->user()->id)->findOrFail($id);

        $events = $order->webhookEvents()
            ->select([
                'id',
                'order_id',
                'waybill_number',
                'raw_status',
                'mapped_status',
                'mapped_extended_status',
                'decision',
                'note',
                'payload',
                'headers',
                'received_at',
                'created_at',
            ])
            ->limit(50)
            ->get();

        return response()->json($events);
    }

    public function updateStatus(Request $request, int $id): JsonResponse
    {
        $data  = $request->validate([
            'status'                => 'required|in:confirmed,dispatched,confirm_draft',
            'order_status_extended' => 'nullable|string',
            'note'                  => 'nullable|string|max:300',
        ]);

        $order = Order::forSeller($request->user()->id)->findOrFail($id);
        $from  = $order->status;

        if (in_array($order->status, ['dispatched', 'in_transit', 'out_for_delivery', 'delivered', 'failed', 'returned', 'cancelled'])) {
            return response()->json(['message' => 'Status cannot be changed after dispatch. Post-dispatch updates come from courier callbacks/sync.'], 403);
        }

        $syncToFDE = ($data['status'] === 'dispatched');
        $dispatchMode = $this->resolveCourierDispatchMode((string) ($order->deliver_id ?: $order->deliver_name ?: ''));
        $isPersonalDeliver = $dispatchMode['mode'] === 'personal';
        $isFardarNewApi = $dispatchMode['mode'] === 'fardar_new_api';

        if ($syncToFDE && $isFardarNewApi) {
            try {
                $result = DB::transaction(function () use ($order, $request, $data, $from) {
                    $lockedOrder = Order::with(['seller.courierAccount', 'items', 'waybill'])
                        ->lockForUpdate()
                        ->findOrFail($order->id);

                    $waybill = $this->courierService->dispatchShipment($lockedOrder);

                    $lockedOrder->update([
                        'status' => 'dispatched',
                        'dispatched_at' => now(),
                    ]);

                    OrderStatusLog::create([
                        'order_id'    => $lockedOrder->id,
                        'from_status' => $from,
                        'to_status'   => 'dispatched',
                        'note'        => $data['note'] ?? 'Status updated by seller',
                        'changed_by'  => $request->user()->id,
                        'source'      => 'seller',
                    ]);

                    $this->sendCxStatusSms($lockedOrder->fresh(), 'dispatched');

                    return [
                        'order' => $lockedOrder->fresh(['items', 'waybill']),
                        'waybill' => $waybill,
                    ];
                });

                return response()->json([
                    'message'      => 'Order status updated and synced to Fardar.',
                    'order'        => $result['order'],
                    'waybill'      => $result['waybill'],
                    'dispatch_mode' => $dispatchMode,
                    'sync_status'  => 'success',
                    'sync_message' => 'Order synced to Fardar successfully.',
                ]);
            } catch (\Throwable $e) {
                Log::error('Order Fardar sync failed', [
                    'order_id' => $order->id,
                    'message' => $e->getMessage(),
                ]);

                return response()->json([
                    'message'      => 'Fardar sync failed: ' . $e->getMessage(),
                    'order'        => $order->fresh(['items', 'waybill']),
                    'dispatch_mode' => $dispatchMode,
                    'sync_status'  => 'failed',
                    'sync_message' => 'Fardar sync failed. Order is NOT marked as dispatched.',
                ], 422);
            }
        }

        if ($syncToFDE) {
            $result = DB::transaction(function () use ($order, $request, $data, $from, $isPersonalDeliver) {
                $lockedOrder = Order::with(['items', 'waybill'])
                    ->lockForUpdate()
                    ->findOrFail($order->id);

                $selectedCourier = $lockedOrder->deliver_id ?: $lockedOrder->deliver_name;
                $lockedOrder->update([
                    'status' => 'dispatched',
                    'courier_name' => $selectedCourier ?: ($isPersonalDeliver ? 'Personal Deliver' : $lockedOrder->courier_name),
                    'dispatched_at' => now(),
                ]);

                OrderStatusLog::create([
                    'order_id'    => $lockedOrder->id,
                    'from_status' => $from,
                    'to_status'   => 'dispatched',
                    'note'        => $data['note'] ?? 'Status updated by seller',
                    'changed_by'  => $request->user()->id,
                    'source'      => 'seller',
                ]);

                $this->sendCxStatusSms($lockedOrder->fresh(), 'dispatched');

                return $lockedOrder->fresh(['items', 'waybill']);
            });

            $syncMessage = $isPersonalDeliver
                ? 'Personal deliver selected. Courier API sync skipped.'
                : 'Selected courier is not yet API-integrated. Dispatch recorded without courier sync.';

            return response()->json([
                'message'      => 'Order status updated.',
                'order'        => $result,
                'dispatch_mode' => $dispatchMode,
                'sync_status'  => 'skipped',
                'sync_message' => $syncMessage,
            ]);
        }

        $statusMap = [
            'return_received' => ['status' => 'returned', 'order_status_extended' => 'return_received'],
            'exchange'        => ['status' => 'returned', 'order_status_extended' => 'exchange'],
            'confirm_draft'   => ['status' => 'pending',  'is_draft' => false],
        ];

        $updates = $statusMap[$data['status']] ?? ['status' => $data['status']];
        if ($data['status'] === 'confirm_draft') {
            $updates['waybill_number'] = null;
            $updates['courier_waybill_id'] = null;
            $updates['courier_tracking_url'] = null;
            $updates['courier_name'] = null;
            $updates['dispatched_at'] = null;
        }
        if (isset($data['order_status_extended'])) {
            $updates['order_status_extended'] = $data['order_status_extended'];
        }

        $order->update($updates);

        OrderStatusLog::create([
            'order_id'    => $order->id,
            'from_status' => $from,
            'to_status'   => $updates['status'] ?? $data['status'],
            'note'        => $data['note'] ?? 'Status updated by seller',
            'changed_by'  => $request->user()->id,
            'source'      => 'seller',
        ]);

        $this->sendCxStatusSms($order->fresh(), $data['status']);

        return response()->json(['message' => 'Order status updated.', 'order' => $order]);
    }

    private function resolveCourierDispatchMode(string $deliver): array
    {
        $normalized = strtolower(trim($deliver));
        $webhookEndpoint = rtrim((string) config('app.url'), '/') . '/api/webhook/courier';

        if ($normalized === '' || str_contains($normalized, 'personal deliver')) {
            return [
                'mode' => 'personal',
                'sync_required' => false,
                'webhook_endpoint' => null,
            ];
        }

        if (str_contains($normalized, 'fardar express domestic (pvt) ltd - new api')) {
            return [
                'mode' => 'fardar_new_api',
                'sync_required' => true,
                'webhook_endpoint' => $webhookEndpoint,
            ];
        }

        return [
            'mode' => 'other_provider',
            'sync_required' => false,
            'webhook_endpoint' => $webhookEndpoint,
        ];
    }

    public function cancel(Request $request, int $id): JsonResponse
    {
        $order = Order::forSeller($request->user()->id)->findOrFail($id);

        if ($order->status !== 'pending') {
            return response()->json(['message' => 'Only pending orders can be cancelled.'], 422);
        }

        DB::transaction(function () use ($order, $request) {
            $this->restoreInventoryForOrder($order);

            $order->update(['status' => 'cancelled']);

            if (!$order->is_draft) {
                $this->creditService->refundCredit($request->user(), $order->order_number, 'Order cancelled by seller');
            }
        });

        OrderStatusLog::create([
            'order_id'    => $order->id,
            'from_status' => 'pending',
            'to_status'   => 'cancelled',
            'note'        => 'Cancelled by seller',
            'changed_by'  => $request->user()->id,
            'source'      => 'seller',
        ]);

        return response()->json(['message' => 'Order cancelled and credit refunded.']);
    }

    public function destroy(Request $request, int $id): JsonResponse
    {
        $order = Order::forSeller($request->user()->id)->with('items')->findOrFail($id);

        if (in_array($order->status, ['dispatched', 'in_transit', 'out_for_delivery', 'delivered', 'failed', 'returned'])) {
            return response()->json(['message' => 'Dispatched orders cannot be deleted.'], 422);
        }

        DB::transaction(function () use ($order, $request) {
            if ($order->status === 'pending') {
                $this->restoreInventoryForOrder($order);
                if (!$order->is_draft) {
                    $this->creditService->refundCredit($request->user(), $order->order_number, 'Order deleted by seller');
                }
            }

            $order->delete();
        });

        return response()->json(['message' => 'Order deleted successfully.']);
    }

    public function downloadWaybill(Request $request, int $id)
    {
        $order = Order::forSeller($request->user()->id)
            ->with(['waybill', 'seller'])
            ->findOrFail($id);

        if (!$order->waybill) {
            return response()->json(['message' => 'Waybill is available after dispatch sync.'], 422);
        }

        $waybill = $order->waybill;

        // Resolve the best barcode: prefer waybill_number (the real Fardar ID) over stored barcode
        // field which may contain the placeholder 'API--------' from old dispatches.
        $isUsable = function (?string $v): bool {
            if (!is_string($v) || trim($v) === '') return false;
            $v = trim($v);
            if (preg_match('/^api-+$/i', $v)) return false;
            return strlen(preg_replace('/[-_\s]+/', '', $v)) >= 4;
        };

        $resolvedBarcode = null;
        $barcodeCandidates = [
            $order->waybill_number,
            $order->courier_waybill_id,
            data_get($waybill, 'courier_response.raw_response.waybill_no'),
            data_get($waybill, 'courier_response.raw_response.waybill_id'),
            data_get($waybill, 'waybill_number'),
            data_get($waybill, 'barcode'),
            data_get($waybill, 'courier_response.raw_response.barcode_number'),
            data_get($waybill, 'courier_response.raw_response.barcode_no'),
            data_get($waybill, 'courier_response.barcode'),
        ];
        foreach ($barcodeCandidates as $candidate) {
            if ($isUsable($candidate)) {
                $resolvedBarcode = trim($candidate);
                break;
            }
        }

        if (!$resolvedBarcode) {
            return response()->json([
                'message' => 'Waybill ID not available yet. Please re-dispatch to regenerate.',
            ], 422);
        }

        $freshOrder = $order->fresh(['waybill', 'seller', 'items']);
        $waybillPaper = [0, 0, 283.46, 425.20]; // 100mm x 150mm

        $pdf = Pdf::loadView('waybill', [
            'order'         => $freshOrder,
            'waybill'       => $freshOrder->waybill,
            'barcode_value' => $resolvedBarcode,
            'waybill_number' => $resolvedBarcode,
        ])->setPaper($waybillPaper, 'portrait');

        return $pdf->download("waybill-{$order->order_number}.pdf");
    }

    public function downloadInvoice(Request $request, int $id)
    {
        $order = Order::forSeller($request->user()->id)
            ->with(['items.product', 'seller', 'waybill'])
            ->findOrFail($id);

        if (!$order->waybill) {
            return response()->json(['message' => 'Invoice download requires a dispatched order with waybill.'], 422);
        }

        $pdf = Pdf::loadView('pdf.invoice', ['order' => $order]);

        return $pdf->stream("invoice-{$order->order_number}.pdf");
    }

    public function downloadInvoicesBulk(Request $request)
    {
        $data = $request->validate([
            'ids'   => 'required|array|min:1|max:200',
            'ids.*' => 'required|integer',
        ]);

        $orders = $this->loadSelectedOrdersForSeller(
            $request->user()->id,
            $data['ids'],
            ['items.product', 'seller', 'waybill']
        );

        if ($orders->isEmpty()) {
            return response()->json(['message' => 'No matching orders found for bulk invoice printing.'], 422);
        }

        $pdf = Pdf::loadView('pdf.invoice_bulk', [
            'orders'       => $orders->values(),
            'generated_at' => now()->format('d M Y H:i'),
        ])->setPaper('A4', 'portrait');

        $filename = 'invoices-bulk-' . now()->format('Ymd-His') . '.pdf';
        return $pdf->download($filename);
    }

    public function downloadWaybillsBulk(Request $request)
    {
        $data = $request->validate([
            'ids'   => 'required|array|min:1|max:200',
            'ids.*' => 'required|integer',
        ]);

        $orders = $this->loadSelectedOrdersForSeller(
            $request->user()->id,
            $data['ids'],
            ['waybill', 'seller', 'items']
        );

        if ($orders->isEmpty()) {
            return response()->json(['message' => 'No matching orders found for bulk waybill printing.'], 422);
        }

        $isUsable = function (?string $v): bool {
            if (!is_string($v) || trim($v) === '') {
                return false;
            }

            $v = trim($v);
            // Reject placeholder-only values like API--------.
            if (preg_match('/^api-+$/i', $v)) {
                return false;
            }

            return strlen(preg_replace('/[-_\s]+/', '', $v)) >= 4;
        };

        $eligible = $orders->filter(function (Order $order) use ($isUsable) {
            if (!$order->waybill) {
                return false;
            }

            $candidates = [
                $order->waybill_number,
                $order->courier_waybill_id,
                data_get($order, 'waybill.courier_response.raw_response.waybill_no'),
                data_get($order, 'waybill.courier_response.raw_response.waybill_id'),
                data_get($order, 'waybill.waybill_number'),
                data_get($order, 'waybill.barcode'),
            ];

            foreach ($candidates as $candidate) {
                if ($isUsable($candidate)) {
                    return true;
                }
            }

            return false;
        })->values();

        if ($eligible->isEmpty()) {
            return response()->json(['message' => 'Selected orders do not have valid waybill IDs yet.'], 422);
        }

        $waybillPaper = [0, 0, 283.46, 425.20]; // 100mm x 150mm

        $pdf = Pdf::loadView('pdf.waybill_bulk', [
            'orders'        => $eligible,
            'generated_at'  => now()->format('d M Y H:i'),
        ])->setPaper($waybillPaper, 'portrait');

        $filename = 'waybills-bulk-' . now()->format('Ymd-His') . '.pdf';
        return $pdf->download($filename);
    }

    public function downloadDispatchNoteBulk(Request $request)
    {
        $data = $request->validate([
            'ids'   => 'required|array|min:1|max:400',
            'ids.*' => 'required|integer',
        ]);

        $seller = $request->user();

        $orders = $this->loadSelectedOrdersForSeller(
            $seller->id,
            $data['ids'],
            ['items.product', 'seller', 'waybill']
        );

        if ($orders->isEmpty()) {
            return response()->json(['message' => 'No matching orders found for dispatch note export.'], 422);
        }

        $resolveWaybill = static function (Order $order): string {
            $candidates = [
                $order->waybill_number,
                $order->courier_waybill_id,
                data_get($order, 'waybill.courier_response.raw_response.waybill_no'),
                data_get($order, 'waybill.courier_response.raw_response.waybill_id'),
                data_get($order, 'waybill.waybill_number'),
                data_get($order, 'waybill.barcode'),
            ];

            foreach ($candidates as $candidate) {
                $value = trim((string) $candidate);
                if ($value !== '' && !preg_match('/^api-+$/i', $value)) {
                    return $value;
                }
            }

            return '-';
        };

        $resolveDescription = static function (Order $order): string {
            if ($order->relationLoaded('items') && $order->items->isNotEmpty()) {
                $parts = $order->items->map(function ($item) {
                    $name = trim((string) ($item->description ?: $item->product_name ?: data_get($item, 'product.name') ?: 'Item'));
                    $qty = (int) ($item->qty ?? $item->quantity ?? 1);
                    return $name . ' - ' . max($qty, 1);
                })->all();

                return implode(' | ', array_slice($parts, 0, 3));
            }

            $fallback = trim((string) ($order->product_description ?: $order->product_name ?: 'Item'));
            $qty = (int) ($order->quantity ?? 1);
            return $fallback . ' - ' . max($qty, 1);
        };

        $rows = $orders->map(function (Order $order) use ($resolveWaybill, $resolveDescription) {
            return [
                'waybill_id'   => $resolveWaybill($order),
                'description'  => $resolveDescription($order),
                'cod_amount'   => (float) ($order->cod_amount ?? 0),
            ];
        })->values();

        // Aggressively fill the available A4 page area to avoid large in-page blank gaps.
        $firstPageRowsLimit = 62;
        $otherPageRowsLimit = 72;

        $firstPageRows = $rows->take($firstPageRowsLimit)->values();
        $remainingRows = $rows->slice($firstPageRowsLimit)->values();
        $otherPages = $remainingRows->chunk($otherPageRowsLimit)->values();

        $receiverName = trim((string) (
            $orders->first()?->deliver_name
            ?: $orders->first()?->deliver_id
            ?: $orders->first()?->courier_name
            ?: 'Courier'
        ));

        $dispatchNoteNo = 'DN-' . str_pad((string) $seller->id, 2, '0', STR_PAD_LEFT) . '-' . now()->format('Ymd');

        $pdf = Pdf::loadView('pdf.dispatch_note_bulk', [
            'first_page_rows'  => $firstPageRows,
            'other_pages'      => $otherPages,
            'first_page_limit' => $firstPageRowsLimit,
            'other_page_limit' => $otherPageRowsLimit,
            'dispatch_note_no' => $dispatchNoteNo,
            'dispatch_date'    => now()->format('d / m / Y'),
            'dispatch_time'    => now()->format('H:i'),
            'sender'           => [
                'name'    => $seller->business_name ?: $seller->name,
                'address' => trim((string) ($seller->address ?: '')),
                'contact' => trim((string) ($seller->mobile ?: '')),
                'logo'    => $seller->profile_photo,
            ],
            'receiver'         => [
                'name'    => $receiverName,
                'address' => '',
                'contact' => '',
            ],
        ])->setPaper('A4', 'portrait');

        $filename = 'dispatch-note-' . now()->format('Ymd-His') . '.pdf';
        return $pdf->download($filename);
    }

    public function stats(Request $request): JsonResponse
    {
        $sellerId = $request->user()->id;
        $base = $this->sellerOrdersForUi((int) $sellerId);

        $weeklyOrders = collect(range(6, 0))->map(function ($daysAgo) use ($sellerId) {
            $date = now()->subDays($daysAgo);
            $weeklyBase = $this->sellerOrdersForUi((int) $sellerId);
            return [
                'day'       => $date->format('D'),
                'orders'    => (clone $weeklyBase)->whereDate('created_at', $date)->count(),
                'delivered' => (clone $weeklyBase)->whereDate('created_at', $date)->where('status', 'delivered')->count(),
            ];
        })->values();

        return response()->json([
            'total'                => (clone $base)->count(),
            'pending'              => (clone $base)->where('status','pending')->where('is_draft',0)->count(),
            'delivered'            => (clone $base)->where('status','delivered')->count(),
            'returned'             => (clone $base)->where('status','returned')->count(),
            'in_transit'           => (clone $base)->whereIn('status', ['dispatched', 'processing', 'in_transit', 'out_for_delivery'])->count(),
            'today_new'            =>
                (clone $base)->today()->where('status','pending')->where('is_draft',0)->count()
                + (clone $base)->whereDate('dispatched_at', today())->where('is_draft',0)->count(),
            'today_delivered'      => (clone $base)->whereDate('delivered_at', today())->count(),
            'today_returned'       => (clone $base)->whereDate('returned_at', today())->count(),
            'today_ongoing'        => (clone $base)->today()->whereIn('status',['processing','in_transit','out_for_delivery'])->count(),
            'month_new'            => (clone $base)->whereMonth('created_at', now()->month)->where('status','pending')->count(),
            'month_delivered'      => (clone $base)->whereYear('delivered_at', now()->year)->whereMonth('delivered_at', now()->month)->count(),
            'month_returned'       => (clone $base)->whereYear('returned_at', now()->year)->whereMonth('returned_at', now()->month)->count(),
            'this_month'           => (clone $base)->whereMonth('created_at', now()->month)->count(),
            'credit_balance'       => $this->creditService->getBalance($request->user()),
            'low_credit_threshold' => config('cod.low_credit_threshold', 10),
            'seller_approved'      => $request->user()->isSellerApproved(),
            'weekly_orders'        => $weeklyOrders,
        ]);
    }

    public function syncStatus(Request $request): JsonResponse
    {
        $sellerId = $request->user()->id;
        $limit = (int) $request->input('limit', 50);

        $result = app(FardarStatusSyncService::class)->syncForSeller($sellerId, max(1, min($limit, 300)));

        return response()->json([
            'message' => 'Status synchronization complete.',
            'summary' => $result,
        ]);
    }

    public function fardarStats(Request $request): JsonResponse
    {
        $sellerId = $request->user()->id;
        $cutoff   = now()->subHours(24);
        $base = $this->sellerOrdersForUi((int) $sellerId);
        return response()->json([
            'not_updated' => (clone $base)->whereIn('status', ['processing', 'in_transit', 'out_for_delivery'])->where('updated_at', '<', $cutoff)->count(),
            'updated'     => (clone $base)->whereIn('status', ['processing', 'in_transit', 'out_for_delivery', 'delivered'])->where('updated_at', '>=', $cutoff)->count(),
            'last_update' => now()->format('Y-m-d H:i:s'),
        ]);
    }

    public function fardarMirror(Request $request): JsonResponse
    {
        $sellerId = (int) $request->user()->id;
        $query = $this->sellerOrdersForUi($sellerId)
            ->with('waybill')
            ->whereNotNull('courier_raw_status_bucket');

        $this->applyFardarMirrorFilters($query, $request);

        $query->orderByRaw('COALESCE(courier_raw_status_at, updated_at, created_at) DESC');

        $perPage = max(1, min((int) $request->input('per_page', 25), 200));
        $orders = $query->paginate($perPage);

        return response()->json($orders);
    }

    public function fardarMirrorStats(Request $request): JsonResponse
    {
        $sellerId = (int) $request->user()->id;
        $base = $this->sellerOrdersForUi($sellerId)
            ->whereNotNull('courier_raw_status_bucket');

        $this->applyFardarMirrorFilters($base, $request, false);

        $totalTracked = (clone $base)->count();
        $bucketRows = (clone $base)
            ->selectRaw('courier_raw_status_bucket as bucket, COUNT(*) as count')
            ->groupBy('courier_raw_status_bucket')
            ->orderByDesc('count')
            ->get();

        return response()->json([
            'total_tracked' => $totalTracked,
            'buckets' => $bucketRows,
            'updated_at' => now()->toDateTimeString(),
        ]);
    }

    public function fardarParity(Request $request): JsonResponse
    {
        $sellerId = (int) $request->user()->id;
        $rows = $this->buildFardarParityRows($sellerId, $request);

        $perPage = max(1, min((int) $request->input('per_page', 25), 200));
        $page = max(1, (int) $request->input('page', 1));
        $total = $rows->count();
        $pageRows = $rows->slice(($page - 1) * $perPage, $perPage)->values();

        return response()->json(new LengthAwarePaginator(
            $pageRows,
            $total,
            $perPage,
            $page,
            ['path' => $request->url(), 'pageName' => 'page']
        ));
    }

    public function fardarParityStats(Request $request): JsonResponse
    {
        $sellerId = (int) $request->user()->id;
        $rows = $this->buildFardarParityRows($sellerId, $request);

        $bucketRows = $rows
            ->groupBy('courier_raw_status_bucket')
            ->map(fn (Collection $group, string $bucket) => [
                'bucket' => $bucket,
                'count' => $group->count(),
            ])
            ->sortByDesc('count')
            ->values();

        $decisionRows = $rows
            ->groupBy('decision')
            ->map(fn (Collection $group, string $decision) => [
                'decision' => $decision,
                'count' => $group->count(),
            ])
            ->sortByDesc('count')
            ->values();

        return response()->json([
            'total_tracked' => $rows->count(),
            'buckets' => $bucketRows,
            'decisions' => $decisionRows,
            'latest_callback_at' => $rows->max('callback_at'),
            'updated_at' => now()->toDateTimeString(),
        ]);
    }

    public function getNotes(Request $request, int $id): JsonResponse
    {
        $order = Order::forSeller($request->user()->id)->with('statusLogs')->findOrFail($id);
        $notes = [];
        if ($order->seller_note) {
            $parsed = json_decode($order->seller_note, true);
            if (is_array($parsed)) {
                $notes = $parsed;
            } else {
                $notes[] = ['id' => 1, 'note' => $order->seller_note, 'reminder_date' => null, 'created_by' => $request->user()->name, 'created_at' => $order->updated_at];
            }
        }
        return response()->json($notes);
    }

    public function addNote(Request $request, int $id): JsonResponse
    {
        $data  = $request->validate(['note' => 'required|string|max:1000', 'reminder_date' => 'nullable|date']);
        $order = Order::forSeller($request->user()->id)->findOrFail($id);

        $existing = [];
        if ($order->seller_note) {
            $parsed = json_decode($order->seller_note, true);
            if (is_array($parsed)) $existing = $parsed;
        }

        $existing[] = ['id' => count($existing) + 1, 'note' => $data['note'], 'reminder_date' => $data['reminder_date'] ?? null, 'created_by' => $request->user()->name, 'created_at' => now()->toISOString()];
        $order->update(['seller_note' => json_encode($existing)]);

        return response()->json(['message' => 'Note added.', 'notes' => $existing], 201);
    }

    public function remarks(Request $request, int $id): JsonResponse
    {
        $order = Order::forSeller($request->user()->id)->findOrFail($id);
        return response()->json(['remarks' => $order->dispatch_remarks, 'seller_note' => $order->seller_note]);
    }

    public function updateOrder(Request $request, $id): JsonResponse
    {
        $seller = $request->user();
        $order  = Order::forSeller($seller->id)->findOrFail($id);

        $data = $request->validate([
            'customer_name'          => 'nullable|string|max:100',
            'customer_phone'         => 'nullable|string|max:15',
            'customer_phone_2'       => 'nullable|string|max:15',
            'customer_address'       => 'nullable|string|max:500',
            'customer_city'          => 'nullable|string|max:100',
            'customer_district'      => 'nullable|string|max:100',
            'product_name'           => 'nullable|string|max:200',
            'product_description'    => 'nullable|string|max:500',
            'quantity'               => 'nullable|integer|min:1|max:99',
            'delivery_charge'        => 'nullable|numeric|min:0',
            'actual_delivery_charge' => 'nullable|numeric|min:0',
            'return_charges'         => 'nullable|numeric|min:0',
            'payment_type'           => 'nullable|in:cod,discount_cod,discounted_cod,prepaid,free',
            'weight'                 => 'nullable|numeric|min:0',
            'deliver_id'             => 'nullable|string|max:100',
            'lead_source'            => 'nullable|string|max:100',
            'remarks'                => 'nullable|string|max:500',
            'old_waybill_id'         => 'nullable|string|max:100',
            'payment_status'         => 'nullable|in:paid,not_paid,pending',
            'dispatch_remarks'       => 'nullable|string|max:300',
            'seller_note'            => 'nullable|string|max:500',
            'items'                  => 'nullable|array|min:1',
            'items.*.product_id'     => 'nullable|integer',
            'items.*.item_code'      => 'nullable|string|max:50',
            'items.*.description'    => 'required_with:items|string|max:500',
            'items.*.quantity'       => 'required_with:items|integer|min:1',
            'items.*.selling_price'  => 'required_with:items|numeric|min:0',
        ]);

        if (($data['payment_type'] ?? '') === 'discount_cod') {
            $data['payment_type'] = 'discounted_cod';
        }

        // Keep deliver_id and deliver_name aligned on updates as well.
        if (!empty($data['deliver_id']) && empty($data['deliver_name'])) {
            $data['deliver_name'] = $data['deliver_id'];
        }
        if (!empty($data['deliver_name']) && empty($data['deliver_id'])) {
            $data['deliver_id'] = $data['deliver_name'];
        }

        $response = DB::transaction(function () use ($order, $data) {
            $previousItems = $order->items()->get(['product_id', 'quantity']);
            $updateData = collect($data)->except(['items', 'quantity', 'product_name', 'product_description', 'old_waybill_id', 'remarks'])->filter(fn($value) => !is_null($value))->toArray();

            if (!empty($data['product_name'])) {
                $updateData['product_name'] = $data['product_name'];
            }
            if (!empty($data['product_description'])) {
                $updateData['product_description'] = $data['product_description'];
            }

            if (array_key_exists('remarks', $data)) {
                $updateData['dispatch_remarks'] = $data['remarks'];
            }
            if (array_key_exists('old_waybill_id', $data) && !empty($data['old_waybill_id'])) {
                $updateData['waybill_number'] = $data['old_waybill_id'];
            }

            if (!empty($data['items'])) {
                $items              = collect($data['items']);
                $computedItemsTotal = $items->sum(fn($item) => ((int)($item['quantity'] ?? 0)) * ((float)($item['selling_price'] ?? 0)));
                $paymentType        = $data['payment_type'] ?? $order->payment_type ?? 'cod';
                $deliveryCharge     = array_key_exists('delivery_charge', $data) ? (float)($data['delivery_charge'] ?? 0) : (float)($order->delivery_charge ?? 0);

                $updateData['cod_amount']          = $this->resolveCodAmount($data, $computedItemsTotal, $deliveryCharge, $paymentType, (float)($order->cod_amount ?? 0));
                $updateData['quantity']            = (int)($items->sum('quantity') ?: 1);
                $updateData['product_name']        = $updateData['product_name'] ?? ($items->first()['description'] ?? $order->product_name ?? 'Order Items');
                $updateData['product_description'] = $updateData['product_description'] ?? $items->pluck('description')->filter()->implode(', ');

                // Restore stock from the old item lines before applying new quantities.
                foreach ($previousItems as $oldItem) {
                    if (!$oldItem->product_id) {
                        continue;
                    }
                    Product::where('id', $oldItem->product_id)
                        ->where('seller_id', $order->seller_id)
                        ->increment('quantity', (int) $oldItem->quantity);
                }

                $requestedByProduct = collect($data['items'])
                    ->filter(fn($item) => !empty($item['product_id']))
                    ->groupBy(fn($item) => (int) $item['product_id'])
                    ->map(fn($rows) => (int) collect($rows)->sum(fn($row) => (int) ($row['quantity'] ?? 1)));

                $lockedProducts = Product::where('seller_id', $order->seller_id)
                    ->whereIn('id', $requestedByProduct->keys()->all())
                    ->lockForUpdate()
                    ->get()
                    ->keyBy('id');

                foreach ($requestedByProduct as $productId => $requestedQty) {
                    $product = $lockedProducts->get((int) $productId);
                    if (!$product) {
                        throw ValidationException::withMessages([
                            'items' => ['One selected product no longer exists. Please reselect item lines.'],
                        ]);
                    }

                    if ((int) $product->quantity < (int) $requestedQty) {
                        throw ValidationException::withMessages([
                            'items' => ["Insufficient stock for {$product->name}. Available: {$product->quantity}, requested: {$requestedQty}."],
                        ]);
                    }
                }

                $order->items()->delete();
                foreach ($data['items'] as $item) {
                    $qty = (int)$item['quantity'];
                    $price = (float)$item['selling_price'];

                    if (!empty($item['product_id'])) {
                        /** @var Product|null $product */
                        $product = $lockedProducts->get((int) $item['product_id']);

                        if (!$product) {
                            throw ValidationException::withMessages([
                                'items' => ['One selected product no longer exists. Please reselect item lines.'],
                            ]);
                        }

                        $product->decrement('quantity', $qty);
                        $product->quantity = max(0, (int) $product->quantity - $qty);
                    }

                    OrderItem::create(['order_id' => $order->id, 'product_id' => $item['product_id'] ?? null, 'item_code' => $item['item_code'] ?? null, 'description' => $item['description'] ?? null, 'quantity' => $qty, 'selling_price' => $price, 'total' => $qty * $price]);
                }
            }

            if (!empty($data['customer_phone_2']) && empty($updateData['customer_alt_phone'])) {
                $updateData['customer_alt_phone'] = $data['customer_phone_2'];
            }

            $order->update($updateData);
            return response()->json(['message' => 'Order updated.', 'order' => $order->fresh(['items', 'waybill'])]);
        });

        return $response;
    }

    private function sendCxStatusSms(Order $order, string $status): void
    {
        $statusMap = ['dispatched' => 'Dispatch to Deliver', 'out_for_delivery' => 'Out for Delivery', 'delivered' => 'Delivered', 'returned' => 'Return to Seller', 'failed' => 'Failed Delivery', 'cancelled' => 'Cancelled', 'confirmed' => 'Order Confirmed'];
        $statusCode = $statusMap[$status] ?? null;
        if (!$statusCode) return;
        try {
            $message = $this->smsService->buildCxMessage($order, $statusCode);
            if ($message) $this->smsService->sendSellerCxNotification($order, $message);
        } catch (\Throwable $e) {
            \Log::warning('CX SMS failed: ' . $e->getMessage());
        }
    }

    private function loadSelectedOrdersForSeller(int $sellerId, array $ids, array $with = []): Collection
    {
        $orderedIds = array_values(array_unique(array_map('intval', $ids)));
        $positions = array_flip($orderedIds);

        return Order::forSeller($sellerId)
            ->whereIn('id', $orderedIds)
            ->with($with)
            ->get()
            ->sortBy(fn (Order $order) => $positions[$order->id] ?? PHP_INT_MAX)
            ->values();
    }

    private function resolveCodAmount(array $data, float $itemsTotal, float $deliveryCharge, string $paymentType, float $fallback = 0): float
    {
        if ($paymentType === 'discount_cod') {
            $paymentType = 'discounted_cod';
        }

        $amount = match ($paymentType) {
            'cod'            => $itemsTotal + $deliveryCharge,
            'discounted_cod' => array_key_exists('cod_amount', $data)
                ? (float) $data['cod_amount']
                : ((float) $fallback ?: ($itemsTotal + $deliveryCharge)),
            'prepaid', 'free' => 0,
            default          => $itemsTotal + $deliveryCharge,
        };
        return round(max(0, $amount), 2);
    }

    private function restoreInventoryForOrder(Order $order): void
    {
        if ($order->is_draft) {
            return;
        }

        $order->loadMissing('items');

        foreach ($order->items as $item) {
            if (!$item->product_id) {
                continue;
            }

            Product::where('id', $item->product_id)
                ->where('seller_id', $order->seller_id)
                ->increment('quantity', (int) $item->quantity);
        }
    }

    private function isDuplicateOrderNumberException(QueryException $e): bool
    {
        $message = mb_strtolower($e->getMessage());
        $errorCode = (int) ($e->errorInfo[1] ?? 0);

        return $errorCode === 1062 && str_contains($message, 'orders_order_number_unique');
    }

    private function applyFardarMirrorFilters($query, Request $request, bool $withSearch = true): void
    {
        $bucket = $request->input('bucket');
        if (empty($bucket)) {
            $bucket = $request->input('bucket[]');
        }

        if (!empty($bucket)) {
            $bucketValues = is_array($bucket) ? $bucket : [$bucket];
            $bucketValues = array_values(array_filter(array_map(
                static fn ($value) => strtolower(trim((string) $value)),
                $bucketValues
            )));

            if (!empty($bucketValues)) {
                $query->whereIn('courier_raw_status_bucket', $bucketValues);
            }
        }

        $fromDate = trim((string) $request->input('from_date', $request->input('date_from', '')));
        $toDate = trim((string) $request->input('to_date', $request->input('date_to', '')));
        $activityDate = trim((string) $request->input('date_activity', ''));

        if ($activityDate !== '') {
            $query->whereDate(DB::raw('COALESCE(courier_raw_status_at, updated_at, created_at)'), $activityDate);
        } else {
            if ($fromDate !== '') {
                $query->whereDate(DB::raw('COALESCE(courier_raw_status_at, updated_at, created_at)'), '>=', $fromDate);
            }
            if ($toDate !== '') {
                $query->whereDate(DB::raw('COALESCE(courier_raw_status_at, updated_at, created_at)'), '<=', $toDate);
            }
        }

        if (!$withSearch) {
            return;
        }

        $globalQuery = trim((string) $request->input('q', $request->input('search', '')));
        if ($globalQuery !== '') {
            $like = '%' . $globalQuery . '%';
            $query->where(function ($q) use ($like) {
                $q->where('order_number', 'like', $like)
                    ->orWhere('waybill_number', 'like', $like)
                    ->orWhere('courier_waybill_id', 'like', $like)
                    ->orWhere('customer_name', 'like', $like)
                    ->orWhere('customer_phone', 'like', $like)
                    ->orWhere('customer_address', 'like', $like)
                    ->orWhere('courier_raw_status', 'like', $like)
                    ->orWhere('courier_raw_status_bucket', 'like', $like);
            });
        }
    }

    private function buildFardarParityRows(int $sellerId, Request $request): Collection
    {
        $eventTimeExpr = 'COALESCE(e.received_at, e.created_at)';

        $latestIds = CourierWebhookEvent::query()
            ->from('courier_webhook_events as e')
            ->join('orders as o', 'o.id', '=', 'e.order_id')
            ->where('o.seller_id', $sellerId)
            ->whereNotNull('e.waybill_number')
            ->where('e.waybill_number', '!=', '')
            ->whereNotNull('e.raw_status');

        $this->applyParityDateFilters($latestIds, $request, $eventTimeExpr);

        $latestIds = $latestIds
            ->selectRaw('MAX(e.id) as latest_event_id')
            ->groupBy('e.waybill_number');

        $rows = CourierWebhookEvent::query()
            ->from('courier_webhook_events as e')
            ->joinSub($latestIds, 'latest_events', function ($join) {
                $join->on('latest_events.latest_event_id', '=', 'e.id');
            })
            ->join('orders as o', 'o.id', '=', 'e.order_id')
            ->where('o.seller_id', $sellerId)
            ->orderByRaw($eventTimeExpr . ' DESC')
            ->get([
                'e.id',
                'e.order_id',
                'e.waybill_number',
                'e.raw_status',
                'e.mapped_status',
                'e.mapped_extended_status',
                'e.decision',
                'e.note',
                'e.received_at',
                'e.created_at',
                'o.order_number',
                'o.customer_name',
                'o.status',
                'o.order_status_extended',
            ])
            ->map(function ($row) {
                $bucket = $this->normalizeMirrorBucket((string) $row->raw_status);

                return [
                    'id' => 'event-' . $row->id,
                    'event_id' => $row->id,
                    'order_id' => $row->order_id,
                    'waybill_number' => $row->waybill_number,
                    'order_number' => $row->order_number,
                    'customer_name' => $row->customer_name,
                    'courier_raw_status' => $row->raw_status,
                    'courier_raw_status_bucket' => $bucket,
                    'courier_raw_status_at' => $row->received_at ?? $row->created_at,
                    'callback_at' => $row->created_at,
                    'decision' => $row->decision,
                    'decision_note' => $row->note,
                    'status' => $row->status,
                    'order_status_extended' => $row->order_status_extended,
                    'mapped_status' => $row->mapped_status,
                    'mapped_extended_status' => $row->mapped_extended_status,
                ];
            });

        $bucket = $request->input('bucket');
        if (empty($bucket)) {
            $bucket = $request->input('bucket[]');
        }
        if (!empty($bucket)) {
            $bucketValues = is_array($bucket) ? $bucket : [$bucket];
            $bucketValues = array_values(array_filter(array_map(
                static fn ($value) => strtolower(trim((string) $value)),
                $bucketValues
            )));

            if (!empty($bucketValues)) {
                $rows = $rows->filter(fn (array $row) => in_array($row['courier_raw_status_bucket'], $bucketValues, true))->values();
            }
        }

        $globalQuery = trim((string) $request->input('q', $request->input('search', '')));
        if ($globalQuery !== '') {
            $needle = strtolower($globalQuery);
            $rows = $rows->filter(function (array $row) use ($needle) {
                foreach (['waybill_number', 'order_number', 'customer_name', 'courier_raw_status', 'courier_raw_status_bucket', 'decision'] as $field) {
                    $value = strtolower((string) ($row[$field] ?? ''));
                    if ($value !== '' && str_contains($value, $needle)) {
                        return true;
                    }
                }

                return false;
            })->values();
        }

        return $rows;
    }

    private function applyParityDateFilters($query, Request $request, string $eventTimeExpr): void
    {
        $fromDate = trim((string) $request->input('from_date', $request->input('date_from', '')));
        $toDate = trim((string) $request->input('to_date', $request->input('date_to', '')));
        $activityDate = trim((string) $request->input('date_activity', ''));

        if ($activityDate !== '') {
            $query->whereDate(DB::raw($eventTimeExpr), $activityDate);
            return;
        }

        if ($fromDate !== '') {
            $query->whereDate(DB::raw($eventTimeExpr), '>=', $fromDate);
        }

        if ($toDate !== '') {
            $query->whereDate(DB::raw($eventTimeExpr), '<=', $toDate);
        }
    }

    private function normalizeMirrorBucket(?string $rawStatus): string
    {
        $normalized = strtolower(trim((string) preg_replace('/[^a-z0-9]+/i', '_', (string) $rawStatus), '_'));

        return $normalized !== '' ? $normalized : 'unknown';
    }

    private function sellerOrdersForUi(int $sellerId, bool $includeHistoricalForSearch = false)
    {
        $query = Order::forSeller($sellerId);

        if ($includeHistoricalForSearch) {
            return $query;
        }

        $cutoff = $this->resolveSellerUiStartDate($sellerId);

        if ($cutoff) {
            // Use lifecycle activity date instead of created_at-only.
            // Some legacy rows were migrated later but represent older business activity.
            $query->whereRaw(
                'COALESCE(delivered_at, returned_at, dispatched_at, created_at) >= ?',
                [$cutoff->toDateTimeString()]
            );
        }

        return $query;
    }

    private function resolveSellerUiStartDate(int $sellerId): ?Carbon
    {
        $perSeller = config('cod.seller_ui_data_start_dates', []);
        $configured = null;

        if (is_array($perSeller)) {
            $configured = $perSeller[(string) $sellerId] ?? $perSeller[$sellerId] ?? null;
        }

        // Keep Captain's seller account aligned with go-live date unless overridden by config.
        if ($configured === null && $sellerId === 1165406) {
            $configured = config('cod.courier_webhook_min_event_at', '2026-04-27 00:00:00');
        }

        if ($configured === null || trim((string) $configured) === '') {
            $configured = config('cod.ui_data_start_default', '');
        }

        if ($configured === null || trim((string) $configured) === '') {
            return null;
        }

        try {
            return Carbon::parse((string) $configured)->startOfDay();
        } catch (\Throwable $e) {
            Log::warning('Invalid seller UI data start date config', [
                'seller_id' => $sellerId,
                'configured_value' => $configured,
                'message' => $e->getMessage(),
            ]);

            return null;
        }
    }
}
