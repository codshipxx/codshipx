<?php

namespace App\Http\Controllers\Seller;

use App\Http\Controllers\Controller;
use App\Models\CodPaymentEntry;
use App\Models\CourierCompany;
use App\Models\Expense;
use App\Models\GeneralPayment;
use App\Models\MarketingExpense;
use App\Models\Order;
use App\Services\FardarFinanceSyncService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class FinanceController extends Controller
{
    /* ─────────────────────────── EXPENSES ─────────────────────────── */

    public function expensesList(Request $request): JsonResponse
    {
        $seller = $request->user();
        $q = Expense::where('seller_id', $seller->id);
        if ($request->from_date) $q->whereDate('expense_date', '>=', $request->from_date);
        if ($request->to_date)   $q->whereDate('expense_date', '<=', $request->to_date);
        if ($request->category)  $q->where('category', $request->category);
        return response()->json($q->orderByDesc('expense_date')->orderByDesc('id')->get());
    }

    public function expenseStore(Request $request): JsonResponse
    {
        $data = $request->validate([
            'category'     => 'required|string|max:200',
            'expense_date' => 'required|date',
            'amount'       => 'required|numeric|min:0',
            'description'  => 'nullable|string|max:1000',
        ]);
        $expense = Expense::create(array_merge($data, ['seller_id' => $request->user()->id]));
        return response()->json($expense, 201);
    }

    public function expenseUpdate(Request $request, int $id): JsonResponse
    {
        $expense = Expense::where('seller_id', $request->user()->id)->findOrFail($id);
        $data = $request->validate([
            'category'     => 'sometimes|string|max:200',
            'expense_date' => 'sometimes|date',
            'amount'       => 'sometimes|numeric|min:0',
            'description'  => 'nullable|string|max:1000',
        ]);
        $expense->update($data);
        return response()->json($expense);
    }

    public function expenseDestroy(Request $request, int $id): JsonResponse
    {
        Expense::where('seller_id', $request->user()->id)->findOrFail($id)->delete();
        return response()->json(['message' => 'Deleted']);
    }

    /* ─────────────────────────── COD PAYMENTS ─────────────────────── */

    public function codReceived(Request $request): JsonResponse
    {
        $seller = $request->user();
        $q = Order::where('seller_id', $seller->id)
            ->where('status', 'delivered')
            ->where('payment_status', 'paid');
        if ($request->from_date) $q->whereDate('delivered_at', '>=', $request->from_date);
        if ($request->to_date)   $q->whereDate('delivered_at', '<=', $request->to_date);
        if ($request->waybill)   $q->where('waybill_number', 'like', "%{$request->waybill}%");
        if ($request->order_number) $q->where('order_number', 'like', "%{$request->order_number}%");
        if ($request->customer_name) $q->where('customer_name', 'like', "%{$request->customer_name}%");
        $orders = $q->orderByDesc('delivered_at')->paginate($request->per_page ?? 10);
        return response()->json($orders);
    }

    public function codPending(Request $request): JsonResponse
    {
        $seller = $request->user();
        $q = Order::where('seller_id', $seller->id)
            ->where('status', 'delivered')
            ->where(fn($qq) => $qq->where('payment_status', 'not_paid')->orWhereNull('payment_status'));
        if ($request->from_date)  $q->whereDate('delivered_at', '>=', $request->from_date);
        if ($request->to_date)    $q->whereDate('delivered_at', '<=', $request->to_date);
        if ($request->waybill)    $q->where('waybill_number', 'like', "%{$request->waybill}%");
        if ($request->order_number) $q->where('order_number', 'like', "%{$request->order_number}%");
        $orders = $q->orderByDesc('delivered_at')->paginate($request->per_page ?? 10);
        return response()->json($orders);
    }

    public function markCodPaid(Request $request, int $id): JsonResponse
    {
        $order = Order::where('seller_id', $request->user()->id)->findOrFail($id);
        $order->update(['payment_status' => 'paid']);
        return response()->json(['message' => 'Marked as paid']);
    }

    public function markCodUnpaid(Request $request, int $id): JsonResponse
    {
        $order = Order::where('seller_id', $request->user()->id)->findOrFail($id);
        $order->update(['payment_status' => 'not_paid']);
        return response()->json(['message' => 'Marked as not paid']);
    }

    public function codLedgerReceived(Request $request): JsonResponse
    {
        return $this->codLedgerList($request, 'received');
    }

    public function codLedgerPending(Request $request): JsonResponse
    {
        return $this->codLedgerList($request, 'pending');
    }

    public function codLedgerOngoing(Request $request): JsonResponse
    {
        return $this->codLedgerList($request, 'ongoing');
    }

    public function codLedgerInvoicesReceived(Request $request): JsonResponse
    {
        return $this->codLedgerInvoices($request, 'received');
    }

    public function codLedgerInvoicesPending(Request $request): JsonResponse
    {
        return $this->codLedgerInvoices($request, 'pending');
    }

    public function codLedgerInvoiceDetailsReceived(Request $request): JsonResponse
    {
        return $this->codLedgerInvoiceDetails($request, 'received');
    }

    public function codLedgerInvoiceDetailsPending(Request $request): JsonResponse
    {
        return $this->codLedgerInvoiceDetails($request, 'pending');
    }

    public function codLedgerImportReceived(Request $request): JsonResponse
    {
        return $this->codLedgerImport($request, 'received');
    }

    public function codLedgerImportPending(Request $request): JsonResponse
    {
        return $this->codLedgerImport($request, 'pending');
    }

    public function codLedgerDeleteInvoicesReceived(Request $request): JsonResponse
    {
        return $this->codLedgerDeleteInvoices($request, 'received');
    }

    public function codLedgerDeleteInvoicesPending(Request $request): JsonResponse
    {
        return $this->codLedgerDeleteInvoices($request, 'pending');
    }

    public function codLedgerImportOngoing(Request $request): JsonResponse
    {
        return $this->codLedgerImport($request, 'ongoing');
    }

    public function codLedgerDestroy(Request $request, int $id): JsonResponse
    {
        CodPaymentEntry::where('seller_id', $request->user()->id)->findOrFail($id)->delete();

        return response()->json(['message' => 'Deleted']);
    }

    public function syncCodFromFardar(Request $request): JsonResponse
    {
        $seller = $request->user();
        $replaceExisting = (bool) $request->boolean('replace_existing', false);

        try {
            $result = app(FardarFinanceSyncService::class)->syncForSeller($seller, $replaceExisting);

            if (!($result['ok'] ?? false)) {
                return response()->json([
                    'message' => $result['message'] ?? 'Fardar finance sync failed.',
                    'sync' => $result,
                ], 422);
            }

            return response()->json([
                'message' => $result['message'] ?? 'Fardar finance sync completed.',
                'sync' => $result,
            ]);
        } catch (\Throwable $e) {
            return response()->json([
                'message' => 'Reverse API sync failed: ' . $e->getMessage(),
            ], 422);
        }
    }

    /* ─────────────────────────── GENERAL PAYMENTS ─────────────────── */

    public function generalPaymentsList(Request $request): JsonResponse
    {
        $seller = $request->user();
        $q = GeneralPayment::where('seller_id', $seller->id);
        if ($request->from_date)    $q->whereDate('payment_date', '>=', $request->from_date);
        if ($request->to_date)      $q->whereDate('payment_date', '<=', $request->to_date);
        if ($request->deliver_name) $q->where('deliver_name', 'like', "%{$request->deliver_name}%");
        return response()->json($q->orderByDesc('payment_date')->orderByDesc('id')->get());
    }

    public function generalPaymentStore(Request $request): JsonResponse
    {
        $data = $request->validate([
            'deliver_name'  => 'nullable|string|max:200',
            'payment_date'  => 'required|date',
            'amount'        => 'required|numeric|min:0',
            'description'   => 'nullable|string|max:1000',
        ]);
        $payment = GeneralPayment::create(array_merge($data, ['seller_id' => $request->user()->id]));
        return response()->json($payment, 201);
    }

    public function generalPaymentDestroy(Request $request, int $id): JsonResponse
    {
        GeneralPayment::where('seller_id', $request->user()->id)->findOrFail($id)->delete();
        return response()->json(['message' => 'Deleted']);
    }

    /* ─────────────────────────── MARKETING EXPENSES ───────────────── */

    public function marketingList(Request $request): JsonResponse
    {
        $seller = $request->user();
        $q = MarketingExpense::where('seller_id', $seller->id)->with('product:id,name');
        if ($request->from_date)     $q->whereDate('expense_date', '>=', $request->from_date);
        if ($request->to_date)       $q->whereDate('expense_date', '<=', $request->to_date);
        if ($request->product_id)    $q->where('product_id', $request->product_id);
        if ($request->expenses_type) $q->where('expenses_type', $request->expenses_type);
        return response()->json($q->orderByDesc('expense_date')->orderByDesc('id')->get());
    }

    public function marketingStore(Request $request): JsonResponse
    {
        $data = $request->validate([
            'product_id'    => 'nullable|integer|exists:products,id',
            'expense_date'  => 'required|date',
            'expenses_type' => 'nullable|string|max:100',
            'description'   => 'nullable|string|max:1000',
            'amount'        => 'required|numeric|min:0',
        ]);
        $expense = MarketingExpense::create(array_merge($data, ['seller_id' => $request->user()->id]));
        $expense->load('product:id,name');
        return response()->json($expense, 201);
    }

    public function marketingDestroy(Request $request, int $id): JsonResponse
    {
        MarketingExpense::where('seller_id', $request->user()->id)->findOrFail($id)->delete();
        return response()->json(['message' => 'Deleted']);
    }

    /* ─────────────────────────── COURIERS LIST ─────────────────────── */

    public function couriersList(Request $request): JsonResponse
    {
        $couriers = CourierCompany::activeNames();
        // Also get any distinct deliver names from orders
        $fromOrders = Order::where('seller_id', $request->user()->id)
            ->whereNotNull('deliver_name')
            ->distinct()->pluck('deliver_name')->toArray();
        $merged = array_unique(array_merge($couriers, $fromOrders));
        sort($merged);
        return response()->json($merged);
    }

    private function codLedgerList(Request $request, string $status): JsonResponse
    {
        $seller = $request->user();

        $q = CodPaymentEntry::where('seller_id', $seller->id)
            ->where('status', $status)
            ->orderByDesc('payment_date')
            ->orderByDesc('id');

        if ($request->filled('from_date')) {
            $q->whereDate('payment_date', '>=', $request->from_date);
        }
        if ($request->filled('to_date')) {
            $q->whereDate('payment_date', '<=', $request->to_date);
        }
        if ($request->filled('waybill')) {
            $q->where('waybill_number', 'like', '%' . $request->waybill . '%');
        }
        if ($request->filled('order_number')) {
            $q->where('order_number', 'like', '%' . $request->order_number . '%');
        }

        $entries = $q->paginate((int) ($request->per_page ?? 25));
        $summaryBase = CodPaymentEntry::where('seller_id', $seller->id)->where('status', $status);

        if ($request->filled('from_date')) {
            $summaryBase->whereDate('payment_date', '>=', $request->from_date);
        }
        if ($request->filled('to_date')) {
            $summaryBase->whereDate('payment_date', '<=', $request->to_date);
        }

        $summary = [
            'total_parcel_amount' => (float) $summaryBase->sum('parcel_amount'),
            'total_delivery_fee' => (float) $summaryBase->sum('delivery_fee'),
            'total_return_fee' => (float) $summaryBase->sum('return_fee'),
            'total_cod_commission' => (float) $summaryBase->sum('cod_commission_amount'),
            'total_sub_pay_amount' => (float) $summaryBase->sum('sub_pay_amount'),
            'total_pay_amount' => (float) $summaryBase->sum('pay_amount'),
            'total_previous_credit_balance' => (float) $summaryBase->sum('previous_credit_balance'),
        ];

        if ($status === 'ongoing') {
            $totalCount = (int) (clone $summaryBase)->count();
            $returnCount = (int) (clone $summaryBase)
                ->where(function ($q) {
                    $q->where('delivery_status', 'like', '%return%')
                        ->orWhere(function ($qq) {
                            $qq->where('return_fee', '>', 0)
                                ->where('parcel_amount', '<=', 0);
                        });
                })
                ->count();

            $summary['parcel_count'] = $totalCount;
            $summary['return_completed_parcel_count'] = $returnCount;
            $summary['delivered_parcel_count'] = max($totalCount - $returnCount, 0);
        }

        $data = collect($entries->items())->map(function ($entry) {
            $meta = is_array($entry->meta ?? null) ? $entry->meta : [];
            $raw = is_array($meta['raw_row'] ?? null) ? $meta['raw_row'] : [];

            $entry->delivered_by = $entry->delivered_by ?: (trim((string) (
                $raw['Delivered By']
                ?? $raw['delivered_by']
                ?? $raw['DeliveredBy']
                ?? ''
            )) ?: null);

            $entry->delivery_status = $entry->delivery_status ?: (trim((string) (
                $raw['Delivery Status']
                ?? $raw['delivery_status']
                ?? ''
            )) ?: null);

            return $entry;
        })->values();

        return response()->json([
            'data' => $data,
            'current_page' => $entries->currentPage(),
            'last_page' => $entries->lastPage(),
            'per_page' => $entries->perPage(),
            'total' => $entries->total(),
            'summary' => $summary,
        ]);
    }

    private function codLedgerInvoices(Request $request, string $status): JsonResponse
    {
        $seller = $request->user();
        $perPage = (int) ($request->per_page ?? 25);

        $invoiceQuery = CodPaymentEntry::query()
            ->selectRaw("COALESCE(source_file, 'manual') as source_file")
            ->selectRaw('MAX(payment_date) as invoice_date')
            ->selectRaw('COUNT(*) as parcel_count')
            ->selectRaw('SUM(pay_amount) as amount_lkr')
            ->where('seller_id', $seller->id)
            ->where('status', $status)
            ->groupBy('source_file')
            ->orderByDesc('invoice_date')
            ->orderByDesc(DB::raw("COALESCE(source_file, 'manual')"));

        $summaryBase = CodPaymentEntry::query()
            ->where('seller_id', $seller->id)
            ->where('status', $status);

        $invoices = $invoiceQuery->paginate($perPage);

        $clientName = trim((string) ($seller->business_name ?: $seller->name));
        $clientLabel = $clientName !== '' ? $clientName . ' (' . $seller->id . ')' : (string) $seller->id;

        $data = collect($invoices->items())->map(function ($row) use ($clientLabel) {
            $sourceFile = (string) ($row->source_file ?? 'manual');
            $invoiceId = null;
            $batchNum = null;

            if (preg_match('/(\d{5,})/', $sourceFile, $m)) {
                $invoiceId = $m[1];
            }
            if (preg_match('/(BAT[0-9A-Z]+)/i', $sourceFile, $m)) {
                $batchNum = strtoupper($m[1]);
            }

            return [
                'source_file' => $sourceFile,
                'invoice_id' => $invoiceId,
                'batch_num' => $batchNum,
                'invoice_date' => $row->invoice_date,
                'client' => $clientLabel,
                'count' => (int) ($row->parcel_count ?? 0),
                'amount_lkr' => round((float) ($row->amount_lkr ?? 0), 2),
            ];
        })->values();

        return response()->json([
            'data' => $data,
            'current_page' => $invoices->currentPage(),
            'last_page' => $invoices->lastPage(),
            'per_page' => $invoices->perPage(),
            'total' => $invoices->total(),
            'summary' => [
                'total_parcel_count' => (int) $summaryBase->count(),
                'total_amount_lkr' => round((float) $summaryBase->sum('pay_amount'), 2),
                'total_cod_commission' => round((float) $summaryBase->sum('cod_commission_amount'), 2),
            ],
        ]);
    }

    private function codLedgerInvoiceDetails(Request $request, string $status): JsonResponse
    {
        $seller = $request->user();
        $sourceFile = (string) $request->query('source_file', '');

        if ($sourceFile === '') {
            return response()->json(['message' => 'source_file is required.'], 422);
        }

        $entries = CodPaymentEntry::query()
            ->where('seller_id', $seller->id)
            ->where('status', $status)
            ->where('source_file', $sourceFile)
            ->orderBy('id')
            ->get();

        $clientName = trim((string) ($seller->business_name ?: $seller->name));
        $clientLabel = $clientName !== '' ? $clientName . ' (' . $seller->id . ')' : (string) $seller->id;

        $deliveredCount = 0;
        $returnCompletedCount = 0;
        $rows = [];

        foreach ($entries as $index => $entry) {
            $meta = is_array($entry->meta) ? $entry->meta : [];
            $raw = is_array($meta['raw_row'] ?? null) ? $meta['raw_row'] : [];

            $deliveredBy = trim((string) (
                $entry->delivered_by
                ??
                $raw['Delivered By']
                ?? $raw['delivered_by']
                ?? $raw['DeliveredBy']
                ?? ''
            ));

            $deliveryStatus = trim((string) (
                $entry->delivery_status
                ??
                $raw['Delivery Status']
                ?? $raw['delivery_status']
                ?? ''
            ));

            if ($deliveryStatus === '') {
                $deliveryStatus = ((float) $entry->return_fee > 0 && (float) $entry->parcel_amount <= 0)
                    ? 'Return Complete'
                    : 'Delivered';
            }

            $isReturn = stripos($deliveryStatus, 'return') !== false
                || ((float) $entry->return_fee > 0 && (float) $entry->parcel_amount <= 0);

            if ($isReturn) {
                $returnCompletedCount++;
            } else {
                $deliveredCount++;
            }

            $rows[] = [
                'id' => $index + 1,
                'waybill_id' => $entry->waybill_number,
                'order_id' => $entry->order_number,
                'client' => $clientLabel,
                'delivered_date' => $entry->payment_date?->format('Y-m-d') ?? null,
                'delivered_by' => $deliveredBy !== '' ? $deliveredBy : '(0)',
                'delivery_status' => $deliveryStatus,
                'amount' => round((float) $entry->parcel_amount, 2),
                'delivery_fee' => round((float) $entry->delivery_fee, 2),
                'cod_commission' => round((float) $entry->cod_commission_amount, 2),
                'return_fee' => round((float) $entry->return_fee, 2),
            ];
        }

        $summary = [
            'parcel_count' => $entries->count(),
            'delivered_parcel_count' => $deliveredCount,
            'return_completed_parcel_count' => $returnCompletedCount,
            'total_parcel_amount' => round((float) $entries->sum('parcel_amount'), 2),
            'total_delivery_fee' => round((float) $entries->sum('delivery_fee'), 2),
            'total_return_fee' => round((float) $entries->sum('return_fee'), 2),
            'total_cod_commission' => round((float) $entries->sum('cod_commission_amount'), 2),
            'total_previous_credit_balance' => round((float) $entries->sum('previous_credit_balance'), 2),
            'total_sub_pay_amount' => round((float) $entries->sum('sub_pay_amount'), 2),
            'total_pay_amount' => round((float) $entries->sum('pay_amount'), 2),
            'formula_sub_pay_amount' => 'Sub Pay Amount = Total Parcel Amount - (Total Delivery Fee + Total Return Fee + Total COD Commission)',
            'formula_cod_commission' => 'COD Commission = (Parcel Amount - Delivery Fee) * COD Commission Fee %',
            'formula_pay_amount' => 'Pay Amount = Sub Pay Amount - Previous Credit Balance',
        ];

        return response()->json([
            'source_file' => $sourceFile,
            'rows' => $rows,
            'summary' => $summary,
        ]);
    }

    private function codLedgerDeleteInvoices(Request $request, string $status): JsonResponse
    {
        $seller = $request->user();
        $data = $request->validate([
            'source_files' => 'required|array|min:1',
            'source_files.*' => 'required|string|max:255',
        ]);

        $deleted = CodPaymentEntry::query()
            ->where('seller_id', $seller->id)
            ->where('status', $status)
            ->whereIn('source_file', $data['source_files'])
            ->delete();

        return response()->json([
            'message' => 'Selected invoices deleted successfully.',
            'deleted_count' => (int) $deleted,
        ]);
    }

    private function codLedgerImport(Request $request, string $status): JsonResponse
    {
        $seller = $request->user();
        $data = $request->validate([
            'rows' => 'required|array|min:1|max:5000',
            'rows.*' => 'required|array',
            'source_file' => 'nullable|string|max:255',
            'source_type' => 'nullable|in:excel,csv,manual,fardar_api',
            'replace_existing' => 'nullable|boolean',
        ]);

        $preparedRows = [];
        $waybills = [];
        $orderKeys = [];
        foreach ($data['rows'] as $row) {
            $normalized = $this->normalizeLedgerRow($row);
            $calculated = $this->calculateCodAmounts(
                $normalized['parcel_amount'],
                $normalized['delivery_fee'],
                $normalized['return_fee'],
                $normalized['cod_commission_fee_percent'],
                $normalized['previous_credit_balance'],
                $normalized['cod_commission_amount']
            );

            $preparedRows[] = [
                'raw' => $row,
                'normalized' => $normalized,
                'calculated' => $calculated,
            ];

            if (!empty($normalized['waybill_number'])) {
                $waybills[] = (string) $normalized['waybill_number'];
            }
            if (!empty($normalized['order_number'])) {
                $orderKeys[] = (string) $normalized['order_number'];
            }
        }

        $orderLookup = $this->buildOrderLookup($seller->id, $waybills, $orderKeys);
        $now = now();
        $insertRows = [];

        foreach ($preparedRows as $prepared) {
            $row = $prepared['raw'];
            $normalized = $prepared['normalized'];
            $calculated = $prepared['calculated'];

            $linkedOrder = $this->resolveOrderFromLookup($orderLookup, $normalized);
                $orderId = $linkedOrder?->id;

            $insertRows[] = [
                'seller_id' => $seller->id,
                'order_id' => $orderId,
                'status' => $status,
                'payment_date' => $normalized['payment_date'],
                'delivered_by' => $normalized['delivered_by'],
                'delivery_status' => $normalized['delivery_status'],
                    'courier_name' => $normalized['courier_name']
                        ?: $linkedOrder?->courier_name
                        ?: $linkedOrder?->deliver_name
                        ?: 'Fardar',
                    'waybill_number' => $normalized['waybill_number']
                        ?: $linkedOrder?->waybill_number
                        ?: $linkedOrder?->courier_waybill_id,
                    'order_number' => $normalized['order_number']
                        ?: $linkedOrder?->order_number
                        ?: ($linkedOrder ? (string) $linkedOrder->id : null),
                    'customer_name' => $normalized['customer_name']
                        ?: $linkedOrder?->customer_name,
                'parcel_amount' => $normalized['parcel_amount'],
                'delivery_fee' => $normalized['delivery_fee'],
                'return_fee' => $normalized['return_fee'],
                'cod_commission_fee_percent' => $normalized['cod_commission_fee_percent'],
                'previous_credit_balance' => $normalized['previous_credit_balance'],
                'cod_commission_amount' => $calculated['cod_commission_amount'],
                'sub_pay_amount' => $calculated['sub_pay_amount'],
                'pay_amount' => $calculated['pay_amount'],
                'source_type' => $data['source_type'] ?? 'excel',
                'source_file' => $data['source_file'] ?? null,
                'meta' => json_encode([
                    'uploaded_via' => 'seller_finance',
                    'uploaded_at' => now()->toDateTimeString(),
                    'raw_row' => $row,
                ], JSON_UNESCAPED_UNICODE),
                'created_at' => $now,
                'updated_at' => $now,
            ];
        }

        DB::transaction(function () use ($data, $seller, $status, $insertRows): void {
            if (!empty($data['replace_existing'])) {
                CodPaymentEntry::where('seller_id', $seller->id)->where('status', $status)->delete();
            }

            foreach (array_chunk($insertRows, 500) as $chunk) {
                DB::table('cod_payment_entries')->insert($chunk);
            }
        });

        return response()->json([
            'message' => 'COD payment entries imported successfully.',
            'count' => count($insertRows),
            'requested_count' => count($data['rows']),
        ], 201);
    }

    private function buildOrderLookup(int $sellerId, array $waybills, array $orderKeys): array
    {
        $waybillKeys = array_values(array_filter(array_unique(array_map(
            fn($v) => $this->normalizeMatchKey((string) $v),
            $waybills
        ))));

        $orderNumKeys = array_values(array_filter(array_unique(array_map(
            fn($v) => $this->normalizeMatchKey((string) $v),
            $orderKeys
        ))));

        $orderIds = array_values(array_unique(array_map(
            'intval',
            array_filter($orderKeys, fn($v) => ctype_digit((string) $v))
        )));

        if (empty($waybillKeys) && empty($orderNumKeys) && empty($orderIds)) {
            return [
                'by_waybill' => [],
                'by_order_number' => [],
                'by_order_id' => [],
            ];
        }

        $orders = Order::where('seller_id', $sellerId)
            ->where(function ($q) use ($waybillKeys, $orderNumKeys, $orderIds) {
                if (!empty($waybillKeys)) {
                    $q->whereIn(DB::raw('LOWER(TRIM(waybill_number))'), $waybillKeys)
                        ->orWhereIn(DB::raw('LOWER(TRIM(courier_waybill_id))'), $waybillKeys);
                }

                if (!empty($orderNumKeys)) {
                    $q->orWhereIn(DB::raw('LOWER(TRIM(order_number))'), $orderNumKeys);
                }

                if (!empty($orderIds)) {
                    $q->orWhereIn('id', $orderIds);
                }
            })
            ->get(['id', 'order_number', 'waybill_number', 'courier_waybill_id', 'customer_name', 'courier_name', 'deliver_name']);

        $byWaybill = [];
        $byOrderNumber = [];
        $byOrderId = [];

        foreach ($orders as $order) {
            if (!empty($order->waybill_number)) {
                $byWaybill[$this->normalizeMatchKey($order->waybill_number)] = $order;
            }
            if (!empty($order->courier_waybill_id)) {
                $byWaybill[$this->normalizeMatchKey($order->courier_waybill_id)] = $order;
            }
            if (!empty($order->order_number)) {
                $byOrderNumber[$this->normalizeMatchKey($order->order_number)] = $order;
            }
            $byOrderId[(string) $order->id] = $order;
        }

        return [
            'by_waybill' => $byWaybill,
            'by_order_number' => $byOrderNumber,
            'by_order_id' => $byOrderId,
        ];
    }

    private function resolveOrderFromLookup(array $lookup, array $normalized): ?Order
    {
        if (!empty($normalized['waybill_number'])) {
            $k = $this->normalizeMatchKey((string) $normalized['waybill_number']);
            if ($k !== '' && isset($lookup['by_waybill'][$k])) {
                return $lookup['by_waybill'][$k];
            }
        }

        if (!empty($normalized['order_number'])) {
            $orderKey = trim((string) $normalized['order_number']);
            $normOrder = $this->normalizeMatchKey($orderKey);

            if ($normOrder !== '' && isset($lookup['by_order_number'][$normOrder])) {
                return $lookup['by_order_number'][$normOrder];
            }

            if (ctype_digit($orderKey) && isset($lookup['by_order_id'][(string) ((int) $orderKey)])) {
                return $lookup['by_order_id'][(string) ((int) $orderKey)];
            }
        }

        return null;
    }

    private function normalizeMatchKey(?string $value): string
    {
        if ($value === null) {
            return '';
        }

        return strtolower(trim($value));
    }

    private function normalizeLedgerRow(array $row): array
    {
        // Fardar column aliases — covers their portal CSV, per-invoice CSV, and API exports
        $parcelAmount = $this->pickAmount($row, [
            'parcel_amount', 'parcel amount', 'total_parcel_amount',
            'cod_amount', 'cod amount', 'cod',
            'amount', 'amount (lkr)', 'total amount', 'total_amount',
            'collection amount', 'collection_amount',
        ]);
        $deliveryFee = $this->pickAmount($row, [
            'delivery_fee', 'delivery fee', 'total_delivery_fee',
            'delivery_charge', 'delivery charge',
            'del fee', 'del_fee', 'shipping fee', 'shipping_fee',
        ]);
        $returnFee = $this->pickAmount($row, [
            'return_fee', 'return fee', 'total_return_fee',
            'return_charge', 'return charge',
            'ret fee', 'ret_fee',
        ]);
        $commissionPct = $this->pickAmount($row, [
            'cod_commission_fee_percent', 'cod_commission_percent',
            'cod commission %', 'commission_percent', 'commission %',
            'cod commission percent',
        ]);
        $commissionAmount = $this->pickAmount($row, [
            'cod_commission_amount', 'cod commission amount',
            'cod_commission', 'cod commission',
            'commission', 'commission amount', 'commission_amount',
            'service fee', 'service_fee',
        ]);
        $previousCredit = $this->pickAmount($row, [
            'previous_credit_balance', 'previous credit balance',
            'credit_balance', 'previous_balance', 'credit balance',
            'prev credit', 'prev_credit',
        ]);

        if ($commissionAmount <= 0 && $commissionPct > 0) {
            $commissionAmount = (($parcelAmount - $deliveryFee) * $commissionPct) / 100;
        }

        return [
            'payment_date' => $this->normalizeDate($this->pickString($row, [
                'payment_date', 'date', 'last_scan_date', 'last scan date',
                'order_date', 'order date', 'pay date', 'paid date',
                'delivered date', 'delivered_date', 'invoice date', 'invoice_date',
                'dispatch date', 'dispatch_date',
            ])),
            'courier_name' => $this->pickString($row, [
                'courier_name', 'deliver_name', 'courier',
                'courier name', 'deliver name', 'delivery company',
            ]),
            'waybill_number' => $this->pickString($row, [
                'waybill_number', 'waybill', 'waybill_id', 'waybill id',
                'waybill no', 'waybill_no', 'awb', 'awb no', 'awb_no',
                'tracking id', 'tracking_id', 'tracking no', 'tracking_no',
                'barcode', 'consignment no', 'consignment_no',
            ]),
            'order_number' => $this->pickString($row, [
                'order_number', 'order_no', 'order_id', 'order id', 'order',
                'order no', 'invoice no', 'invoice_no', 'invoice id', 'invoice_id',
                'merchant ref', 'merchant_ref', 'merchant reference', 'merchant_reference',
                'reference no', 'reference_no', 'ref no', 'ref_no',
            ]),
            'customer_name' => $this->pickString($row, [
                'customer_name', 'customer', 'recipient_name', 'recipient name',
                'consignee', 'consignee name', 'consignee_name',
                'receiver', 'receiver name', 'receiver_name',
            ]),
            'delivered_by' => $this->pickString($row, [
                'delivered_by', 'delivered by', 'deliver_by', 'deliver by',
                'rider', 'rider_name',
            ]),
            'delivery_status' => $this->pickString($row, [
                'delivery_status', 'delivery status', 'status',
            ]),
            'parcel_amount' => $parcelAmount,
            'delivery_fee' => $deliveryFee,
            'return_fee' => $returnFee,
            'cod_commission_fee_percent' => $commissionPct,
            'cod_commission_amount' => $commissionAmount,
            'previous_credit_balance' => $previousCredit,
        ];
    }

    /**
     * Normalize any date value to Y-m-d:
     * - Excel serial float (e.g. 46097.712) — days from 1899-12-30
     * - ISO datetime string (2026-02-21T19:05:51.000Z)
     * - Any parseable date string
     */
    private function normalizeDate(?string $value): ?string
    {
        if ($value === null || trim($value) === '') {
            return null;
        }

        $val = trim($value);

        // Excel serial number: numeric, typically 20000–60000 for years 1954–2064
        if (is_numeric($val)) {
            $serial = (float) $val;
            if ($serial > 20000 && $serial < 80000) {
                // Excel epoch is Dec 30, 1899
                try {
                    return \Carbon\Carbon::create(1899, 12, 30)
                        ->addDays((int) $serial)
                        ->format('Y-m-d');
                } catch (\Exception $e) {
                    return null;
                }
            }
            return null;
        }

        // Try parsing any date/datetime string
        try {
            return \Carbon\Carbon::parse($val)->format('Y-m-d');
        } catch (\Exception $e) {
            return null;
        }
    }

    private function pickString(array $row, array $keys): ?string
    {
        // Pass 1: exact match
        foreach ($keys as $key) {
            if (array_key_exists($key, $row) && trim((string) $row[$key]) !== '') {
                return trim((string) $row[$key]);
            }
        }

        // Pass 2: normalized match (case-insensitive, any non-alphanumeric → underscore)
        $norm = fn(string $s): string => strtolower(trim((string) preg_replace('/[^a-z0-9]+/i', '_', $s), '_'));
        foreach ($keys as $key) {
            $normKey = $norm($key);
            foreach ($row as $rowKey => $value) {
                if ($norm((string) $rowKey) === $normKey && trim((string) $value) !== '') {
                    return trim((string) $value);
                }
            }
        }

        return null;
    }

    private function pickAmount(array $row, array $keys): float
    {
        // Pass 1: exact match
        foreach ($keys as $key) {
            if (!array_key_exists($key, $row)) {
                continue;
            }
            $raw = str_replace([',', 'Rs', 'LKR', ' '], '', (string) $row[$key]);
            if ($raw !== '') {
                return round((float) $raw, 2);
            }
        }

        // Pass 2: normalized match
        $norm = fn(string $s): string => strtolower(trim((string) preg_replace('/[^a-z0-9]+/i', '_', $s), '_'));
        foreach ($keys as $key) {
            $normKey = $norm($key);
            foreach ($row as $rowKey => $value) {
                if ($norm((string) $rowKey) === $normKey) {
                    $raw = str_replace([',', 'Rs', 'LKR', ' '], '', (string) $value);
                    if ($raw !== '') {
                        return round((float) $raw, 2);
                    }
                }
            }
        }

        return 0.0;
    }

    private function calculateCodAmounts(
        float $parcelAmount,
        float $deliveryFee,
        float $returnFee,
        float $commissionPercent,
        float $previousCreditBalance,
        float $commissionAmount = 0.0
    ): array {
        $codCommissionAmount = $commissionAmount > 0
            ? $commissionAmount
            : ((($parcelAmount - $deliveryFee) * $commissionPercent) / 100);
        $subPayAmount = $parcelAmount - ($deliveryFee + $returnFee + $codCommissionAmount);
        $payAmount = $subPayAmount - $previousCreditBalance;

        return [
            'cod_commission_amount' => round($codCommissionAmount, 2),
            'sub_pay_amount' => round($subPayAmount, 2),
            'pay_amount' => round($payAmount, 2),
        ];
    }
}
