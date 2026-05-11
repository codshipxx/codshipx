<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\CreditTransaction;
use App\Models\Expense;
use App\Models\KycVerification;
use App\Models\Order;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

class ReportController extends Controller
{
    private function scoreSelectClause(): string
    {
        $columns = ['id', 'user_id', 'delivery_rate', 'return_rate'];

        if (Schema::hasColumn('seller_scores', 'score')) {
            $columns[] = 'score';
        }

        if (Schema::hasColumn('seller_scores', 'total_score')) {
            $columns[] = 'total_score';
        }

        return 'score:' . implode(',', $columns);
    }

    /* ── CSV helper ─────────────────────────────────────────────── */
    private function csv(array $headers, array $rows, string $filename)
    {
        $out = implode(',', array_map(fn($h) => '"'.$h.'"', $headers))."\n";
        foreach ($rows as $r) {
            $out .= implode(',', array_map(fn($v) => '"'.str_replace('"','""',$v??'').'"', $r))."\n";
        }
        return response($out, 200, [
            'Content-Type'        => 'text/csv',
            'Content-Disposition' => "attachment; filename=\"{$filename}\"",
        ]);
    }

    /* ── 1. Platform Orders Report ───────────────────────────────── */
    public function orders(Request $request): JsonResponse
    {
        $q = Order::with('seller:id,name,business_name');
        if ($request->seller_id) $q->where('seller_id', $request->seller_id);
        if ($request->status)    $q->where('status', $request->status);
        if ($request->from)      $q->whereDate('created_at', '>=', $request->from);
        if ($request->to)        $q->whereDate('created_at', '<=', $request->to);
        if ($request->district)  $q->where('customer_district', $request->district);
        if ($request->deliver)   $q->where('deliver_name', 'like', "%{$request->deliver}%");
        if ($request->search)    $q->where(fn($x) =>
            $x->where('order_number','like',"%{$request->search}%")
              ->orWhere('customer_name','like',"%{$request->search}%")
        );
        $data = $q->orderByDesc('created_at')->paginate($request->per_page ?? 50);
        return response()->json($data);
    }

    public function ordersExport(Request $request)
    {
        $q = Order::with('seller:id,name,business_name');
        if ($request->seller_id) $q->where('seller_id', $request->seller_id);
        if ($request->status)    $q->where('status', $request->status);
        if ($request->from)      $q->whereDate('created_at', '>=', $request->from);
        if ($request->to)        $q->whereDate('created_at', '<=', $request->to);
        $orders = $q->orderByDesc('created_at')->get();
        $headers = ['Seller','Date','Waybill','Order#','Customer','District','Phone','Item','COD Amt','Status','Deliver'];
        $rows = $orders->map(fn($o) => [
            $o->seller?->business_name, $o->created_at?->format('Y-m-d'),
            $o->waybill_number, $o->order_number, $o->customer_name,
            $o->customer_district, $o->customer_phone, $o->product_name,
            $o->cod_amount, $o->status, $o->deliver_name,
        ])->toArray();
        return $this->csv($headers, $rows, 'platform_orders_'.date('Ymd').'.csv');
    }

    /* ── 2. Seller Performance Report ───────────────────────────── */
    public function sellers(Request $request): JsonResponse
    {
        $scoreSelect = $this->scoreSelectClause();

        $q = User::where('role','seller')
            ->withCount('orders')
            ->withCount(['orders as delivered_count' => fn($x) => $x->where('status','delivered')])
            ->withCount(['orders as returned_count'  => fn($x) => $x->where('status','returned')])
            ->with([$scoreSelect, 'credit:id,user_id,balance']);
        if ($request->search) $q->where(fn($x) =>
            $x->where('name','like',"%{$request->search}%")
              ->orWhere('business_name','like',"%{$request->search}%")
        );
        if ($request->status) $q->where('status', $request->status);
        $data = $q->orderByDesc('orders_count')->paginate($request->per_page ?? 50);
        return response()->json($data);
    }

    public function sellersExport(Request $request)
    {
        $scoreSelect = $this->scoreSelectClause();

        $sellers = User::where('role','seller')
            ->withCount('orders')
            ->withCount(['orders as delivered_count' => fn($x) => $x->where('status','delivered')])
            ->withCount(['orders as returned_count'  => fn($x) => $x->where('status','returned')])
            ->with([$scoreSelect, 'credit:id,user_id,balance'])
            ->orderByDesc('orders_count')->get();
        $headers = ['Seller Name','Business','Mobile','Status','Total Orders','Delivered','Returned','Del Rate%','Return Rate%','Credit Balance','Joined'];
        $rows = $sellers->map(fn($s) => [
            $s->name, $s->business_name, $s->mobile, $s->status,
            $s->orders_count, $s->delivered_count, $s->returned_count,
            $s->score?->delivery_rate ?? 0, $s->score?->return_rate ?? 0,
            $s->credit?->balance ?? 0, $s->created_at?->format('Y-m-d'),
        ])->toArray();
        return $this->csv($headers, $rows, 'seller_performance_'.date('Ymd').'.csv');
    }

    /* ── 3. COD Summary Report ────────────────────────────────────── */
    public function codSummary(Request $request): JsonResponse
    {
        $q = Order::where('status', 'delivered')
            ->select('deliver_name',
                DB::raw('COUNT(*) as order_count'),
                DB::raw('SUM(cod_amount) as total_cod'),
                DB::raw('SUM(CASE WHEN payment_status="paid" THEN cod_amount ELSE 0 END) as paid_cod'),
                DB::raw('SUM(CASE WHEN payment_status!="paid" OR payment_status IS NULL THEN cod_amount ELSE 0 END) as pending_cod')
            )
            ->groupBy('deliver_name');
        if ($request->from) $q->whereDate('created_at', '>=', $request->from);
        if ($request->to)   $q->whereDate('created_at', '<=', $request->to);
        return response()->json($q->orderByDesc('total_cod')->get());
    }

    /* ── 4. Revenue Overview ─────────────────────────────────────── */
    public function revenue(Request $request): JsonResponse
    {
        $from = $request->from ?? now()->subMonths(1)->format('Y-m-d');
        $to   = $request->to   ?? now()->format('Y-m-d');

        $totalOrders    = Order::whereBetween(DB::raw('DATE(created_at)'), [$from, $to])->count();
        $deliveredOrders = Order::where('status','delivered')->whereBetween(DB::raw('DATE(created_at)'), [$from, $to])->count();
        $totalCod       = Order::where('status','delivered')->whereBetween(DB::raw('DATE(created_at)'), [$from, $to])->sum('cod_amount');
        $paidCod        = Order::where('status','delivered')->where('payment_status','paid')->whereBetween(DB::raw('DATE(created_at)'), [$from, $to])->sum('cod_amount');
        $creditsIssued  = CreditTransaction::where('type','free_assign')->whereBetween(DB::raw('DATE(created_at)'), [$from, $to])->sum('amount');

        // Daily breakdown
        $daily = Order::select(DB::raw('DATE(created_at) as date'), DB::raw('COUNT(*) as orders'), DB::raw('SUM(cod_amount) as cod'))
            ->whereBetween(DB::raw('DATE(created_at)'), [$from, $to])
            ->groupBy('date')
            ->orderBy('date')
            ->get();

        return response()->json([
            'total_orders'     => $totalOrders,
            'delivered_orders' => $deliveredOrders,
            'total_cod'        => $totalCod,
            'paid_cod'         => $paidCod,
            'pending_cod'      => $totalCod - $paidCod,
            'credits_issued'   => $creditsIssued,
            'delivery_rate'    => $totalOrders > 0 ? round($deliveredOrders / $totalOrders * 100, 1) : 0,
            'daily'            => $daily,
        ]);
    }

    /* ── 5. Credit Transactions ──────────────────────────────────── */
    public function credits(Request $request): JsonResponse
    {
        $q = CreditTransaction::with('user:id,name,business_name')
            ->when($request->from, fn($x) => $x->whereDate('created_at', '>=', $request->from))
            ->when($request->to,   fn($x) => $x->whereDate('created_at', '<=', $request->to))
            ->when($request->type, fn($x) => $x->where('type', $request->type));
        return response()->json($q->orderByDesc('created_at')->paginate($request->per_page ?? 50));
    }
}
