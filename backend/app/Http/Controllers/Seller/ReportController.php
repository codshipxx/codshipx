<?php

namespace App\Http\Controllers\Seller;

use App\Http\Controllers\Controller;
use App\Models\Expense;
use App\Models\CodPaymentEntry;
use App\Models\GeneralPayment;
use App\Models\Grn;
use App\Models\MarketingExpense;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Product;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class ReportController extends Controller
{
    /* ── Helper: apply common order filters ────────────────────────── */
    private function applyOrderFilters($q, Request $r): void
    {
        if ($r->from_date)     $q->whereDate('orders.created_at', '>=', $r->from_date);
        if ($r->to_date)       $q->whereDate('orders.created_at', '<=', $r->to_date);
        if ($r->deliver)       $q->where('orders.deliver_name', 'like', "%{$r->deliver}%");
        if ($r->status)        $q->where('orders.status', $r->status);
        if ($r->district)      $q->where('orders.customer_district', 'like', "%{$r->district}%");
        if ($r->payment_type)  $q->where('orders.payment_type', $r->payment_type);
        if ($r->lead_source)   $q->where('orders.lead_source', $r->lead_source);
        if ($r->item_name)     $q->where(fn($qq) =>
            $qq->where('orders.product_name', 'like', "%{$r->item_name}%")
               ->orWhere('orders.product_description', 'like', "%{$r->item_name}%")
        );
        if ($r->waybill)       $q->where('orders.waybill_number', 'like', "%{$r->waybill}%");
        if ($r->order_number)  $q->where('orders.order_number', 'like', "%{$r->order_number}%");
        if ($r->customer_name) $q->where('orders.customer_name', 'like', "%{$r->customer_name}%");
    }

    /* ── Export CSV helper ──────────────────────────────────────────── */
    private function csvResponse(array $rows, array $headers, string $filename)
    {
        $csv = implode(',', array_map(fn($h) => '"'.$h.'"', $headers))."\n";
        foreach ($rows as $row) {
            $csv .= implode(',', array_map(fn($v) => '"'.str_replace('"', '""', $v ?? '').'"', $row))."\n";
        }
        return response($csv, 200, [
            'Content-Type'        => 'text/csv',
            'Content-Disposition' => "attachment; filename=\"{$filename}\"",
        ]);
    }

    /* ── 1. Order Report ────────────────────────────────────────────── */
    public function orders(Request $request): JsonResponse
    {
        $sellerId = $request->user()->id;
        $q = Order::where('seller_id', $sellerId);
        $this->applyOrderFilters($q, $request);
        $data = $q->orderByDesc('created_at')->paginate($request->per_page ?? 50);
        return response()->json($data);
    }

    public function ordersExport(Request $request)
    {
        $sellerId = $request->user()->id;
        $q = Order::where('seller_id', $sellerId)->with('items');
        $this->applyOrderFilters($q, $request);
        $orders = $q->orderByDesc('created_at')->get();
        $headers = ['Store','Date','Waybill ID','Order Number','Customer Name','Order Address',
            'District','City','Phone 1','Phone 2','Item Name','Description','Weight(Kg)','Remarks',
            'Lead Source','Payment Type','Deliver','COD Amount','Current Status',
            'Actual Delivery Charge','Delivery Charge','Return Charges'];
        $rows = $orders->map(fn($o) => [
            $o->seller?->business_name ?? '', $o->created_at?->format('Y-m-d H:i:s'),
            $o->waybill_number, $o->order_number, $o->customer_name, $o->customer_address,
            $o->customer_district, $o->customer_city, $o->customer_phone, $o->customer_alt_phone,
            $o->product_name, $o->product_description, $o->weight, $o->remarks,
            $o->lead_source, $o->payment_type, $o->deliver_name, $o->cod_amount, $o->status,
            $o->actual_delivery_charge, $o->delivery_charge, $o->return_charges,
        ])->toArray();
        return $this->csvResponse($rows, $headers, 'order_report_'.date('Ymd').'.csv');
    }

    /* ── 2. Inventory Report ────────────────────────────────────────── */
    public function inventory(Request $request): JsonResponse
    {
        $sellerId = $request->user()->id;
        $q = Product::where('seller_id', $sellerId);
        if ($request->item_name)  $q->where('name', 'like', "%{$request->item_name}%");
        if ($request->from_date)  $q->whereDate('created_at', '>=', $request->from_date);
        if ($request->to_date)    $q->whereDate('created_at', '<=', $request->to_date);
        $data = $q->orderByDesc('created_at')->get();
        return response()->json($data);
    }

    public function inventoryExport(Request $request)
    {
        $sellerId = $request->user()->id;
        $q = Product::where('seller_id', $sellerId);
        if ($request->item_name)  $q->where('name', 'like', "%{$request->item_name}%");
        if ($request->from_date)  $q->whereDate('created_at', '>=', $request->from_date);
        if ($request->to_date)    $q->whereDate('created_at', '<=', $request->to_date);
        $items = $q->orderByDesc('created_at')->get();
        $headers = ['Item Code/Name','Description/Warranty','Created Date','Quantity','Selling Price','Actual Price'];
        $rows = $items->map(fn($p) => [
            $p->name, $p->description, $p->created_at?->format('Y-m-d H:i:s'),
            $p->quantity, $p->selling_price ?? $p->price, $p->actual_price ?? '',
        ])->toArray();
        return $this->csvResponse($rows, $headers, 'inventory_report_'.date('Ymd').'.csv');
    }

    /* ── 3. Delivery Report ─────────────────────────────────────────── */
    public function delivery(Request $request): JsonResponse
    {
        $sellerId = $request->user()->id;
        $q = Order::where('seller_id', $sellerId)
            ->whereIn('status', ['delivered','returned','in_transit','out_for_delivery','dispatched']);
        $this->applyOrderFilters($q, $request);
        if ($request->date_type === 'Delivered Date') {
            if ($request->from_date) $q->whereDate('delivered_at', '>=', $request->from_date);
            if ($request->to_date)   $q->whereDate('delivered_at', '<=', $request->to_date);
        }
        $data = $q->orderByDesc('created_at')->paginate($request->per_page ?? 50);
        return response()->json($data);
    }

    public function deliveryExport(Request $request)
    {
        $sellerId = $request->user()->id;
        $q = Order::where('seller_id', $sellerId);
        $this->applyOrderFilters($q, $request);
        $orders = $q->orderByDesc('created_at')->get();
        $headers = ['Store','Date','Waybill ID','Order Number','Customer Name','Order Address',
            'District','City','Phone 1','Phone 2','Item Name','Description','Weight(Kg)','Remarks',
            'Lead Source','Payment Type','Deliver','COD Amount','Current Status',
            'Actual Delivery Charge','Delivery Charge','Return Charges'];
        $rows = $orders->map(fn($o) => [
            $o->seller?->business_name ?? '', $o->created_at?->format('Y-m-d H:i:s'),
            $o->waybill_number, $o->order_number, $o->customer_name, $o->customer_address,
            $o->customer_district, $o->customer_city, $o->customer_phone, $o->customer_alt_phone,
            $o->product_name, $o->product_description, $o->weight, $o->remarks,
            $o->lead_source, $o->payment_type, $o->deliver_name, $o->cod_amount, $o->status,
            $o->actual_delivery_charge, $o->delivery_charge, $o->return_charges,
        ])->toArray();
        return $this->csvResponse($rows, $headers, 'delivery_report_'.date('Ymd').'.csv');
    }

    /* ── 4. GRN Report ──────────────────────────────────────────────── */
    public function grn(Request $request): JsonResponse
    {
        $sellerId = $request->user()->id;
        $q = Grn::where('seller_id', $sellerId)->with('product:id,name');
        if ($request->item_name)  $q->whereHas('product', fn($p) => $p->where('name', 'like', "%{$request->item_name}%"));
        if ($request->from_date)  $q->whereDate('grn_date', '>=', $request->from_date);
        if ($request->to_date)    $q->whereDate('grn_date', '<=', $request->to_date);
        $data = $q->orderByDesc('grn_date')->get();
        return response()->json($data);
    }

    public function grnExport(Request $request)
    {
        $sellerId = $request->user()->id;
        $q = Grn::where('seller_id', $sellerId)->with('product:id,name');
        if ($request->item_name)  $q->whereHas('product', fn($p) => $p->where('name', 'like', "%{$request->item_name}%"));
        if ($request->from_date)  $q->whereDate('grn_date', '>=', $request->from_date);
        if ($request->to_date)    $q->whereDate('grn_date', '<=', $request->to_date);
        $grns = $q->orderByDesc('grn_date')->get();
        $headers = ['Item','GRN Date','Created Date','Selling Value','Actual Value','Quantity','Description'];
        $rows = $grns->map(fn($g) => [
            $g->product?->name ?? $g->item_code,
            $g->grn_date?->format('Y-m-d'),
            $g->created_at?->format('Y-m-d H:i:s'),
            $g->selling_value, $g->actual_value, $g->quantity, $g->description,
        ])->toArray();
        return $this->csvResponse($rows, $headers, 'grn_report_'.date('Ymd').'.csv');
    }

    /* ── 5. Expenses Report ─────────────────────────────────────────── */
    public function expenses(Request $request): JsonResponse
    {
        $sellerId = $request->user()->id;
        $q = Expense::where('seller_id', $sellerId);
        if ($request->category)  $q->where('category', $request->category);
        if ($request->from_date) $q->whereDate('expense_date', '>=', $request->from_date);
        if ($request->to_date)   $q->whereDate('expense_date', '<=', $request->to_date);
        $items = $q->orderByDesc('expense_date')->get();
        $total = $items->sum('amount');
        return response()->json(['data' => $items, 'total' => $total]);
    }

    public function expensesExport(Request $request)
    {
        $sellerId = $request->user()->id;
        $q = Expense::where('seller_id', $sellerId);
        if ($request->category)  $q->where('category', $request->category);
        if ($request->from_date) $q->whereDate('expense_date', '>=', $request->from_date);
        if ($request->to_date)   $q->whereDate('expense_date', '<=', $request->to_date);
        $items = $q->orderByDesc('expense_date')->get();
        $headers = ['Store','Created Date','Expenses Category','Amount','Description'];
        $rows = $items->map(fn($e) => [
            $request->user()->business_name,
            $e->expense_date?->format('Y-m-d'),
            $e->category, $e->amount, $e->description,
        ])->toArray();
        return $this->csvResponse($rows, $headers, 'expenses_report_'.date('Ymd').'.csv');
    }

    /* ── 6. Income Report ───────────────────────────────────────────── */
    public function income(Request $request): JsonResponse
    {
        $sellerId = $request->user()->id;
        $q = GeneralPayment::where('seller_id', $sellerId);
        if ($request->deliver)   $q->where('deliver_name', 'like', "%{$request->deliver}%");
        if ($request->from_date) $q->whereDate('payment_date', '>=', $request->from_date);
        if ($request->to_date)   $q->whereDate('payment_date', '<=', $request->to_date);
        $items = $q->orderByDesc('payment_date')->get();
        $total = $items->sum('amount');
        return response()->json(['data' => $items, 'total' => $total]);
    }

    public function incomeExport(Request $request)
    {
        $sellerId = $request->user()->id;
        $q = GeneralPayment::where('seller_id', $sellerId);
        if ($request->from_date) $q->whereDate('payment_date', '>=', $request->from_date);
        if ($request->to_date)   $q->whereDate('payment_date', '<=', $request->to_date);
        $items = $q->orderByDesc('payment_date')->get();
        $headers = ['Store','Delivers','Created Date','Amount','Description'];
        $rows = $items->map(fn($p) => [
            $request->user()->business_name,
            $p->deliver_name, $p->payment_date?->format('Y-m-d'), $p->amount, $p->description,
        ])->toArray();
        return $this->csvResponse($rows, $headers, 'income_report_'.date('Ymd').'.csv');
    }

    /* ── 7. Customer Report ─────────────────────────────────────────── */
    public function customers(Request $request): JsonResponse
    {
        $sellerId = $request->user()->id;
        $q = Order::where('seller_id', $sellerId);
        $this->applyOrderFilters($q, $request);
        if ($request->from_date) $q->whereDate('created_at', '>=', $request->from_date);
        if ($request->to_date)   $q->whereDate('created_at', '<=', $request->to_date);
        $data = $q->orderByDesc('created_at')->paginate($request->per_page ?? 50);
        return response()->json($data);
    }

    public function customersExport(Request $request)
    {
        $sellerId = $request->user()->id;
        $q = Order::where('seller_id', $sellerId);
        $this->applyOrderFilters($q, $request);
        $orders = $q->orderByDesc('created_at')->get();
        $headers = ['Date','Store','Customer Name','Order Address','District','City',
            'Phone 1','Phone 2','Lead Source','Item Name','Description'];
        $rows = $orders->map(fn($o) => [
            $o->created_at?->format('Y-m-d H:i:s'),
            $o->seller?->business_name ?? '',
            $o->customer_name, $o->customer_address, $o->customer_district, $o->customer_city,
            $o->customer_phone, $o->customer_alt_phone, $o->lead_source,
            $o->product_name, $o->product_description,
        ])->toArray();
        return $this->csvResponse($rows, $headers, 'customer_report_'.date('Ymd').'.csv');
    }

    /* ── 8. P&L Report ──────────────────────────────────────────────── */
    public function profitLoss(Request $request): JsonResponse
    {
        $sellerId = $request->user()->id;
        $from = $request->from_date ?? date('Y-m-01');
        $to   = $request->to_date   ?? date('Y-m-d');

        $delivered = Order::where('seller_id', $sellerId)
            ->where('status', 'delivered')
            ->whereBetween('created_at', [$from.' 00:00:00', $to.' 23:59:59'])
            ->selectRaw('SUM(cod_amount) as total_cod, SUM(delivery_charge) as total_delivery, SUM(actual_delivery_charge) as total_actual, COUNT(*) as count')
            ->first();

        $returned = Order::where('seller_id', $sellerId)
            ->where('status', 'returned')
            ->whereBetween('created_at', [$from.' 00:00:00', $to.' 23:59:59'])
            ->selectRaw('SUM(return_charges) as total_return_charges, COUNT(*) as count')
            ->first();

        $totalExpenses = Expense::where('seller_id', $sellerId)
            ->whereBetween('expense_date', [$from, $to])
            ->sum('amount');

        $marketingExpenses = MarketingExpense::where('seller_id', $sellerId)
            ->whereBetween('expense_date', [$from, $to])
            ->sum('amount');

        $ledgerCodReceived = (float) CodPaymentEntry::where('seller_id', $sellerId)
            ->where('status', 'received')
            ->whereBetween('payment_date', [$from, $to])
            ->sum('pay_amount');

        $income  = $ledgerCodReceived;
        $expense = (float)$totalExpenses + (float)$marketingExpenses + (float)($returned->total_return_charges ?? 0);
        $profit  = $income - $expense;

        return response()->json([
            'from' => $from, 'to' => $to,
            'total_income'          => $income,
            'total_expenses'        => $totalExpenses,
            'marketing_expenses'    => $marketingExpenses,
            'return_charges'        => (float)($returned->total_return_charges ?? 0),
            'delivered_count'       => (int)($delivered->count ?? 0),
            'returned_count'        => (int)($returned->count ?? 0),
            'gross_profit'          => $profit,
        ]);
    }

    /* ── 9. Item P&L Report ─────────────────────────────────────────── */
    public function itemProfitLoss(Request $request): JsonResponse
    {
        $sellerId = $request->user()->id;

        $q = Product::where('seller_id', $sellerId)
            ->withCount(['orderItems as delivered_count' => fn($qq) =>
                $qq->whereHas('order', fn($o) => $o->where('status', 'delivered'))
            ])
            ->withSum(['orderItems as total_revenue' => fn($qq) =>
                $qq->whereHas('order', fn($o) => $o->where('status', 'delivered'))
            ], 'total_price');

        if ($request->product_id) $q->where('id', $request->product_id);
        if ($request->lead_source) {
            // filter by orders with this lead source
            $q->whereHas('orderItems.order', fn($o) => $o->where('lead_source', $request->lead_source));
        }
        if ($request->from_date) $q->whereDate('created_at', '>=', $request->from_date);
        if ($request->to_date)   $q->whereDate('created_at', '<=', $request->to_date);

        $products = $q->get()->map(function ($p) use ($sellerId, $request) {
            $mktCost = MarketingExpense::where('seller_id', $sellerId)
                ->where('product_id', $p->id)
                ->when($request->from_date, fn($q) => $q->whereDate('expense_date', '>=', $request->from_date))
                ->when($request->to_date,   fn($q) => $q->whereDate('expense_date', '<=', $request->to_date))
                ->sum('amount');

            $revenue = (float)($p->total_revenue ?? 0);
            $cost    = (float)$mktCost;
            return [
                'id'                => $p->id,
                'name'              => $p->name,
                'delivered_count'   => $p->delivered_count,
                'total_revenue'     => $revenue,
                'marketing_cost'    => $cost,
                'gross_profit'      => $revenue - $cost,
            ];
        });

        return response()->json($products);
    }

    public function itemProfitLossExport(Request $request)
    {
        $data = $this->itemProfitLoss($request)->getData();
        $headers = ['Item Name','Delivered Count','Total Revenue','Marketing Cost','Gross Profit'];
        $rows = array_map(fn($p) => [
            $p->name, $p->delivered_count, $p->total_revenue, $p->marketing_cost, $p->gross_profit,
        ], (array)$data);
        return $this->csvResponse($rows, $headers, 'item_pl_report_'.date('Ymd').'.csv');
    }
}
