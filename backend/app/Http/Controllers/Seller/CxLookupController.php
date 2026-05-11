<?php

namespace App\Http\Controllers\Seller;

use App\Http\Controllers\Controller;
use App\Models\Customer;
use App\Models\Order;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class CxLookupController extends Controller
{
    public function lookup(Request $request): JsonResponse
    {
        $mobile = (string) $request->query('mobile', '');
        $digits = preg_replace('/\D+/', '', $mobile) ?? '';
        if ($digits === '' || strlen($digits) < 9) {
            return response()->json(null);
        }

        $sellerId = $request->user()->id;
        $page = max(1, (int) $request->query('page', 1));
        $perPage = min(100, max(1, (int) $request->query('per_page', 5)));
        $viewAll = filter_var($request->query('view_all', false), FILTER_VALIDATE_BOOLEAN);

        // Build common Sri Lankan variants so matching works across 07x and 94x formats.
        $variants = array_values(array_unique(array_filter([
            $digits,
            ltrim($digits, '0'),
            str_starts_with($digits, '94') ? '0' . substr($digits, 2) : null,
            str_starts_with($digits, '0') ? '94' . substr($digits, 1) : null,
        ])));

        $applyPhoneFilter = function ($query) use ($variants) {
            $query->where(function ($q) use ($variants) {
                foreach (['customer_phone', 'customer_phone_2', 'customer_alt_phone'] as $col) {
                    foreach ($variants as $variant) {
                        $q->orWhere($col, 'like', "%{$variant}%")
                          ->orWhereRaw("REPLACE(REPLACE(REPLACE(REPLACE(COALESCE({$col}, ''), '+', ''), ' ', ''), '-', ''), '(', '') LIKE ?", ["%{$variant}%"])
                          ->orWhereRaw("REPLACE(REPLACE(REPLACE(REPLACE(COALESCE({$col}, ''), ')', ''), '+', ''), ' ', ''), '-', '') LIKE ?", ["%{$variant}%"]);
                    }
                }
            });
        };

        // Check if CX has ordered from THIS seller
        $myOrder = Order::where('seller_id', $sellerId)
            ->where($applyPhoneFilter)
            ->orderByDesc('created_at')
            ->first();

        // Check if CX has ordered from any seller (other sellers' data)
        $anyOrder = Order::query()
            ->where($applyPhoneFilter)
            ->orderByDesc('created_at')
            ->first();

        // Calculate CX stats
        $stats = Order::query()
            ->where($applyPhoneFilter)
            ->selectRaw('
                COUNT(*) as total_orders,
                SUM(CASE WHEN status = "returned" THEN 1 ELSE 0 END) as returned_orders,
                SUM(CASE WHEN status = "delivered" THEN 1 ELSE 0 END) as delivered_orders
            ')
            ->first();

        $myOrdersQuery = Order::with(['seller', 'items'])
            ->where('seller_id', $sellerId)
            ->where($applyPhoneFilter)
            ->orderByDesc('created_at');

        $isMyCx = $myOrder !== null;
        $historyTotal = 0;
        $historyOrders = collect();
        if ($isMyCx) {
            $historyQuery = clone $myOrdersQuery;
            $historyTotal = (clone $historyQuery)->count();

            if ($viewAll) {
                $perPage = min(100, max($perPage, $historyTotal));
                $page = 1;
            }

            $historyOrders = $historyQuery
                ->forPage($page, $perPage)
                ->get();
        }

        $totalOrders    = (int)($stats->total_orders ?? 0);
        $returnedOrders = (int)($stats->returned_orders ?? 0);
        $deliveredOrders= (int)($stats->delivered_orders ?? 0);
        $returnRate     = $totalOrders > 0 ? round(($returnedOrders / $totalOrders) * 100, 1) : 0;

        $blacklistThreshold = (int) env('CX_BLACKLIST_RETURN_COUNT', 5);
        $isBlacklisted = $returnedOrders >= $blacklistThreshold;

        // Get or sync CX profile
        $cx = Customer::firstOrCreate(
            ['mobile' => $digits],
            [
                'name'    => $anyOrder?->customer_name,
                'address' => $anyOrder?->customer_address,
                'city'    => $anyOrder?->customer_city,
                'district'=> $anyOrder?->customer_district,
            ]
        );

        // Update dynamic fields
        $cx->update([
            'total_orders'    => $totalOrders,
            'returned_orders' => $returnedOrders,
            'delivered_orders'=> $deliveredOrders,
            'is_blacklisted'  => $isBlacklisted,
            'name'            => $cx->name ?? $anyOrder?->customer_name,
            'address'         => $cx->address ?? $anyOrder?->customer_address,
            'city'            => $cx->city ?? $anyOrder?->customer_city,
            'district'        => $cx->district ?? $anyOrder?->customer_district,
        ]);

        $latestOrder = $myOrder ?? $anyOrder;

        // ── CX Score + Credit Limit Recommendation ─────────────────
        // Score formula: success_rate = (delivered / total) * 100
        $successRate = $totalOrders > 0 ? round(($deliveredOrders / $totalOrders) * 100, 1) : 0.0;

        $scoreLevel = match (true) {
            $successRate >= 90 => 'excellent',
            $successRate >= 70 => 'good',
            $successRate >= 50 => 'risky',
            default => 'dangerous',
        };

        $scoreColor = match ($scoreLevel) {
            'excellent' => '#16a34a', // green
            'good' => '#2563eb',      // blue
            'risky' => '#d97706',     // yellow
            default => '#dc2626',     // red
        };

        // Credit limit formula:
        // 1) Base limit = first successful order value
        // 2) Each success: +increase%
        // 3) Failed/returned/cancelled: -30%
        // 4) Fake/refuse: -50%
        $increasePct = (int) config('cod.cx_credit_limit_increase_pct', 20);
        $failPenaltyPct = (int) config('cod.cx_credit_fail_penalty_pct', 30);
        $fakePenaltyPct = (int) config('cod.cx_credit_fake_penalty_pct', 50);

        $creditLimitReason = null;
        $recommendedCodLimit = null;

        $timeline = Order::query()
            ->where($applyPhoneFilter)
            ->whereIn('status', ['delivered', 'returned', 'cancelled', 'fake_reported'])
            ->orderBy('created_at')
            ->get(['status', 'cod_amount']);

        $currentLimit = null;
        foreach ($timeline as $entry) {
            $amount = (float) ($entry->cod_amount ?? 0);
            $status = (string) $entry->status;

            if ($status === 'delivered') {
                if ($currentLimit === null) {
                    if ($amount > 0) {
                        $currentLimit = $amount;
                    }
                } elseif ($currentLimit > 0) {
                    $currentLimit = $currentLimit + ($currentLimit * ($increasePct / 100));
                }
            } elseif (in_array($status, ['returned', 'cancelled'], true)) {
                if ($currentLimit !== null && $currentLimit > 0) {
                    $currentLimit = $currentLimit - ($currentLimit * ($failPenaltyPct / 100));
                }
            } elseif ($status === 'fake_reported') {
                if ($currentLimit !== null && $currentLimit > 0) {
                    $currentLimit = $currentLimit - ($currentLimit * ($fakePenaltyPct / 100));
                }
            }
        }

        if ($currentLimit !== null) {
            $recommendedCodLimit = max(0, (int) round($currentLimit));
            $creditLimitReason = "Base: first delivered COD. +{$increasePct}% per success, -{$failPenaltyPct}% on fail/return, -{$fakePenaltyPct}% on fake/refuse.";
        } else {
            $creditLimitReason = 'No successful deliveries yet — no recommendation.';
        }

        return response()->json([
            'found'            => true,
            'is_my_cx'         => $isMyCx,
            'history_scope'    => $isMyCx ? 'my_seller' : 'other_sellers',
            'is_blacklisted'   => $isBlacklisted,
            'name'             => $cx->name ?? $latestOrder?->customer_name,
            'address'          => $cx->address ?? $latestOrder?->customer_address,
            'city'             => $cx->city ?? $latestOrder?->customer_city,
            'district'         => $cx->district ?? $latestOrder?->customer_district,
            'phone_2'          => $latestOrder?->customer_phone_2 ?? $latestOrder?->customer_alt_phone,
            'lead_source'      => $latestOrder?->lead_source,
            'remarks'          => $latestOrder?->dispatch_remarks,
            'total_orders'     => $totalOrders,
            'returned_orders'  => $returnedOrders,
            'delivered_orders' => $deliveredOrders,
            'return_rate'      => $returnRate,
            'success_rate'     => $successRate,
            'cx_score'         => $successRate,
            'cx_score_level'   => $scoreLevel,
            'cx_score_color'   => $scoreColor,
            'blacklist_reason'      => $isBlacklisted ? "High return rate: {$returnedOrders} returns" : null,
            'recommended_cod_limit' => $recommendedCodLimit,
            'credit_limit_reason'   => $creditLimitReason,
            'credit_limit_increase_pct' => $increasePct,
            'history_total'    => $historyTotal,
            'history_page'     => $page,
            'history_per_page' => $perPage,
            'history_has_more' => ($page * $perPage) < $historyTotal,
            'recent_orders'    => $historyOrders->map(fn($order) => [
                'id'                => $order->id,
                'order_number'      => $order->order_number,
                'status'            => $order->status,
                'quantity'          => $order->quantity,
                'description'       => $order->product_description,
                'cod_amount'        => $order->cod_amount,
                'delivery_charge'   => $order->delivery_charge,
                'created_at'        => $order->created_at?->toDateTimeString(),
                'seller_name'       => $order->seller?->name,
                'items'             => $order->items->map(fn($item) => [
                    'description'   => $item->description,
                    'quantity'      => $item->quantity,
                    'selling_price' => $item->selling_price,
                    'total'         => $item->total,
                ]),
            ]),
        ]);
    }
}
