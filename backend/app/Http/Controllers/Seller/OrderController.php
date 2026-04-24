<?php

namespace App\Http\Controllers\Seller;

use App\Http\Controllers\Controller;
use App\Mail\OrderStatusMail;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\OrderStatusLog;
use App\Services\CourierService;
use App\Services\CreditService;
use App\Services\SmsService;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;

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
        $query  = Order::forSeller($seller->id)->with(['waybill', 'items']);

        // Handle status[] array from axios paramsSerializer
        $statuses = $request->input('status');
        if (empty($statuses)) {
            $statuses = $request->input('status[]');
        }
        if (!empty($statuses)) {
            $statuses = is_array($statuses) ? $statuses : [$statuses];
            $statuses = array_filter($statuses);
            if (!empty($statuses)) {
                $query->whereIn('status', $statuses)->where('is_draft', false);
            }
        }

        $perPage = (int) $request->input('per_page', 0);
        if ($perPage > 0) {
            $orders = $query->latest()->paginate($perPage);
            return response()->json($orders);
        }

        $orders = $query->latest()->get();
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
            'customer_name'         => 'required|string|max:255',
            'customer_phone'        => 'required|string|max:15',
            'customer_address'      => 'required|string',
            'customer_city'         => 'nullable|string|max:255',
            'customer_district'     => 'required|string|max:255',
            'product_name'          => 'required|string|max:255',
            'quantity'              => 'required|integer|min:1',
            'cod_amount'            => 'required|numeric',
            'delivery_charge'       => 'required|numeric',
            'payment_type'          => 'required|in:cod,discounted_cod,prepaid,free',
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

            $order = Order::create(array_merge($data, [
                'seller_id'    => $seller->id,
                'order_number' => Order::generateOrderNumber(),
            ]));

            // Deduct 1 credit for non-draft orders
            if (!$isDraft) {
                $this->creditService->deductForOrder($seller, $order->order_number);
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
                    \App\Models\Product::where('id', $item['product_id'])
                        ->where('seller_id', $seller->id)
                        ->where('quantity', '>', 0)
                        ->decrement('quantity', $qty);
                }
            }

            return [$order->load(['waybill', 'items']), $isDraft];
        });

        return response()->json([
            'message' => $isDraft ? 'Order saved as draft.' : 'Order created successfully.',
            'order'   => $order,
        ], 201);
    }

    public function show(Request $request, int $id): JsonResponse
    {
        $order = Order::forSeller($request->user()->id)
            ->with(['waybill', 'statusLogs', 'items'])
            ->findOrFail($id);

        return response()->json($order);
    }

    public function updateStatus(Request $request, int $id): JsonResponse
    {
        $data  = $request->validate([
            'status'                => 'required|string',
            'order_status_extended' => 'nullable|string',
            'note'                  => 'nullable|string|max:300',
        ]);

        $order = Order::forSeller($request->user()->id)->findOrFail($id);
        $from  = $order->status;

        if (in_array($order->status, ['dispatched', 'in_transit', 'out_for_delivery', 'delivered', 'failed', 'returned', 'cancelled'])) {
            return response()->json(['message' => 'Status cannot be changed after dispatch. All updates come from FDE.'], 403);
        }

        $syncToFDE = ($data['status'] === 'dispatched');

        $statusMap = [
            'return_received' => ['status' => 'returned', 'order_status_extended' => 'return_received'],
            'exchange'        => ['status' => 'returned', 'order_status_extended' => 'exchange'],
            'confirm_draft'   => ['status' => 'pending',  'is_draft' => false],
        ];

        $updates = $statusMap[$data['status']] ?? ['status' => $data['status']];
        if (isset($data['order_status_extended'])) {
            $updates['order_status_extended'] = $data['order_status_extended'];
        }

        $order->update($updates);

        OrderStatusLog::create([
            'order_id'    => $order->id,
            'from_status' => $from,
            'to_status'   => $data['status'],
            'note'        => $data['note'] ?? 'Status updated by seller',
            'changed_by'  => $request->user()->id,
            'source'      => 'seller',
        ]);

        $seller = $request->user();
        if ($seller->email) {
            try {
                Mail::to($seller->email)->send(
                    new OrderStatusMail($order->fresh(), $updates['status'] ?? $data['status'], $data['note'] ?? '')
                );
            } catch (\Exception $e) {
                \Log::warning('Order status email failed: ' . $e->getMessage());
            }
        }

        $this->sendCxStatusSms($order->fresh(), $data['status']);

        if ($syncToFDE) {
            try {
                $order   = Order::with(['seller.courierAccount', 'items', 'waybill'])->findOrFail($order->id);
                $waybill = $this->courierService->syncShipment($order);
                return response()->json([
                    'message'      => 'Order status updated and synced to FDE.',
                    'order'        => $order->fresh(['items', 'waybill']),
                    'waybill'      => $waybill,
                    'sync_status'  => 'success',
                    'sync_message' => 'Order synced to FDE successfully.',
                ]);
            } catch (\Throwable $e) {
                \Log::warning('Order FDE sync failed', ['order_id' => $order->id, 'message' => $e->getMessage()]);
                return response()->json([
                    'message'      => 'Order status updated, but FDE sync failed: ' . $e->getMessage(),
                    'order'        => $order,
                    'sync_status'  => 'failed',
                    'sync_message' => 'Order saved, but FDE sync failed: ' . $e->getMessage(),
                ]);
            }
        }

        return response()->json(['message' => 'Order status updated.', 'order' => $order]);
    }

    public function cancel(Request $request, int $id): JsonResponse
    {
        $order = Order::forSeller($request->user()->id)->findOrFail($id);

        if ($order->status !== 'pending') {
            return response()->json(['message' => 'Only pending orders can be cancelled.'], 422);
        }

        $order->update(['status' => 'cancelled']);

        $this->creditService->refundCredit($request->user(), $order->order_number, 'Order cancelled by seller');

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

    public function downloadWaybill(Request $request, int $id)
    {
        $order = Order::forSeller($request->user()->id)
            ->with(['waybill', 'seller'])
            ->findOrFail($id);

        if (!$order->waybill) {
            $waybill = $this->courierService->createShipment($order);
            $order->refresh()->load(['seller', 'waybill', 'items']);
            $order->setRelation('waybill', $waybill);
        }

        $pdf = Pdf::loadView('waybill', [
            'order'   => $order->fresh(['waybill', 'seller', 'items']),
            'waybill' => $order->waybill,
        ])->setPaper('A6', 'portrait');

        return $pdf->download("waybill-{$order->order_number}.pdf");
    }

    public function downloadInvoice(Request $request, int $id)
    {
        $order = Order::forSeller($request->user()->id)
            ->with(['items.product', 'seller'])
            ->findOrFail($id);

        $pdf = Pdf::loadView('pdf.invoice', ['order' => $order]);

        return $pdf->stream("invoice-{$order->order_number}.pdf");
    }

    public function stats(Request $request): JsonResponse
    {
        $sellerId = $request->user()->id;

        $weeklyOrders = collect(range(6, 0))->map(function ($daysAgo) use ($sellerId) {
            $date = now()->subDays($daysAgo);
            return [
                'day'       => $date->format('D'),
                'orders'    => Order::forSeller($sellerId)->whereDate('created_at', $date)->count(),
                'delivered' => Order::forSeller($sellerId)->whereDate('created_at', $date)->where('status', 'delivered')->count(),
            ];
        })->values();

        return response()->json([
            'total'                => Order::forSeller($sellerId)->count(),
            'pending'              => Order::forSeller($sellerId)->where('status','pending')->where('is_draft',0)->count(),
            'delivered'            => Order::forSeller($sellerId)->where('status','delivered')->count(),
            'returned'             => Order::forSeller($sellerId)->where('status','returned')->count(),
            'in_transit'           => Order::forSeller($sellerId)->whereIn('status', ['dispatched', 'in_transit', 'out_for_delivery'])->count(),
            'today_new'            => Order::forSeller($sellerId)->today()->where('status','pending')->where('is_draft',0)->count(),
            'today_delivered'      => Order::forSeller($sellerId)->today()->where('status','delivered')->count(),
            'today_returned'       => Order::forSeller($sellerId)->today()->where('status','returned')->count(),
            'today_ongoing'        => Order::forSeller($sellerId)->today()->whereIn('status',['in_transit','out_for_delivery'])->count(),
            'month_new'            => Order::forSeller($sellerId)->whereMonth('created_at', now()->month)->where('status','pending')->count(),
            'month_delivered'      => Order::forSeller($sellerId)->whereMonth('created_at', now()->month)->where('status','delivered')->count(),
            'month_returned'       => Order::forSeller($sellerId)->whereMonth('created_at', now()->month)->where('status','returned')->count(),
            'this_month'           => Order::forSeller($sellerId)->whereMonth('created_at', now()->month)->count(),
            'credit_balance'       => $this->creditService->getBalance($request->user()),
            'low_credit_threshold' => config('cod.low_credit_threshold', 10),
            'seller_approved'      => $request->user()->isSellerApproved(),
            'weekly_orders'        => $weeklyOrders,
        ]);
    }

    public function syncStatus(Request $request): JsonResponse
    {
        $sellerId = $request->user()->id;
        $updated  = Order::forSeller($sellerId)->whereIn('status', ['dispatched', 'in_transit', 'out_for_delivery'])->count();
        return response()->json(['message' => 'Status synchronization complete.', 'synced_count' => $updated]);
    }

    public function fardarStats(Request $request): JsonResponse
    {
        $sellerId = $request->user()->id;
        $cutoff   = now()->subHours(24);
        return response()->json([
            'not_updated' => Order::forSeller($sellerId)->whereIn('status', ['in_transit', 'out_for_delivery'])->where('updated_at', '<', $cutoff)->count(),
            'updated'     => Order::forSeller($sellerId)->whereIn('status', ['in_transit', 'out_for_delivery', 'delivered'])->where('updated_at', '>=', $cutoff)->count(),
            'last_update' => now()->format('Y-m-d H:i:s'),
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
            'payment_type'           => 'nullable|in:cod,discounted_cod,prepaid,free',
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

        $response = DB::transaction(function () use ($order, $data) {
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

                $order->items()->delete();
                foreach ($data['items'] as $item) {
                    $qty = (int)$item['quantity'];
                    $price = (float)$item['selling_price'];
                    OrderItem::create(['order_id' => $order->id, 'product_id' => $item['product_id'] ?? null, 'item_code' => $item['item_code'] ?? null, 'description' => $item['description'] ?? null, 'quantity' => $qty, 'selling_price' => $price, 'total' => $qty * $price]);
                }
            }

            $order->update($updateData);
            return response()->json(['message' => 'Order updated.', 'order' => $order->fresh(['items', 'waybill'])]);
        });

        return $this->syncOrderToCourierIfNeeded($response, $seller);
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

    private function resolveCodAmount(array $data, float $itemsTotal, float $deliveryCharge, string $paymentType, float $fallback = 0): float
    {
        $amount = match ($paymentType) {
            'cod'            => $itemsTotal + $deliveryCharge,
            'discounted_cod' => (float)($data['cod_amount'] ?? $fallback ?: ($itemsTotal + $deliveryCharge)),
            'prepaid', 'free' => 0,
            default          => $itemsTotal + $deliveryCharge,
        };
        return round(max(0, $amount), 2);
    }

    private function syncOrderToCourierIfNeeded(JsonResponse $response, $seller): JsonResponse
    {
        $payload   = $response->getData(true);
        $orderData = $payload['order'] ?? null;

        if (!$orderData || !config('cod.auto_sync_fde_orders') || config('cod.courier_driver') !== 'fardar') {
            return $response;
        }
        if (($orderData['is_draft'] ?? false) || empty($seller?->courierAccount?->is_active)) {
            return $response;
        }

        try {
            $order   = Order::with(['seller.courierAccount', 'items', 'waybill'])->findOrFail($orderData['id']);
            $waybill = $this->courierService->syncShipment($order);
            $payload['order']        = $order->fresh(['items', 'waybill'])->toArray();
            $payload['sync_status']  = 'success';
            $payload['sync_message'] = 'Order synced to FDE successfully.';
            $payload['waybill']      = $waybill->toArray();
            return response()->json($payload, $response->getStatusCode());
        } catch (\Throwable $e) {
            Log::warning('Order FDE sync failed', ['order_id' => $orderData['id'] ?? null, 'message' => $e->getMessage()]);
            $payload['sync_status']  = 'failed';
            $payload['sync_message'] = 'Order saved, but FDE sync failed: ' . $e->getMessage();
            return response()->json($payload, $response->getStatusCode());
        }
    }
}
