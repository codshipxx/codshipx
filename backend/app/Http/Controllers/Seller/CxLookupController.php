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
        $mobile = $request->query('mobile');
        if (!$mobile || strlen($mobile) < 9) {
            return response()->json(null);
        }

        $sellerId = $request->user()->id;

        // Normalize: strip leading 0
        $stripped = ltrim($mobile, '0');

        // Check if CX has ordered from THIS seller
        $myOrder = Order::where('seller_id', $sellerId)
            ->where(function ($q) use ($mobile, $stripped) {
                $q->where('customer_phone', 'like', "%{$mobile}%")
                  ->orWhere('customer_phone', 'like', "%{$stripped}%");
            })
            ->orderByDesc('created_at')
            ->first();

        // Check if CX has ordered from any seller (other sellers' data)
        $anyOrder = Order::where(function ($q) use ($mobile, $stripped) {
                $q->where('customer_phone', 'like', "%{$mobile}%")
                  ->orWhere('customer_phone', 'like', "%{$stripped}%");
            })
            ->orderByDesc('created_at')
            ->first();

        // Calculate CX stats
        $stats = Order::where(function ($q) use ($mobile, $stripped) {
                $q->where('customer_phone', 'like', "%{$mobile}%")
                  ->orWhere('customer_phone', 'like', "%{$stripped}%");
            })
            ->selectRaw('
                COUNT(*) as total_orders,
                SUM(CASE WHEN status = "returned" THEN 1 ELSE 0 END) as returned_orders,
                SUM(CASE WHEN status = "delivered" THEN 1 ELSE 0 END) as delivered_orders
            ')
            ->first();

        $recentMyOrders = Order::with(['seller', 'items'])
            ->where('seller_id', $sellerId)
            ->where(function ($q) use ($mobile, $stripped) {
                $q->where('customer_phone', 'like', "%{$mobile}%")
                  ->orWhere('customer_phone', 'like', "%{$stripped}%");
            })
            ->orderByDesc('created_at')
            ->limit(5)
            ->get();

        $recentOtherOrders = Order::with(['seller', 'items'])
            ->where('seller_id', '!=', $sellerId)
            ->where(function ($q) use ($mobile, $stripped) {
                $q->where('customer_phone', 'like', "%{$mobile}%")
                  ->orWhere('customer_phone', 'like', "%{$stripped}%");
            })
            ->orderByDesc('created_at')
            ->limit(5)
            ->get();

        $recentOrders = $myOrder ? $recentMyOrders : $recentOtherOrders;

        $totalOrders    = (int)($stats->total_orders ?? 0);
        $returnedOrders = (int)($stats->returned_orders ?? 0);
        $deliveredOrders= (int)($stats->delivered_orders ?? 0);
        $returnRate     = $totalOrders > 0 ? round(($returnedOrders / $totalOrders) * 100, 1) : 0;

        $blacklistThreshold = (int) env('CX_BLACKLIST_RETURN_COUNT', 5);
        $isBlacklisted = $returnedOrders >= $blacklistThreshold;

        // Get or sync CX profile
        $cx = Customer::firstOrCreate(
            ['mobile' => $mobile],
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

        $isMyCx = $myOrder !== null;

        // ── CX Credit Limit Recommendation ──────────────────────
        // Only recommend if: CX has delivered orders, return rate < 30%, not blacklisted
        $recommendedCodLimit = null;
        $creditLimitReason   = null;
        $increasePct         = (int) config('cod.cx_credit_limit_increase_pct', 30);

        if ($totalOrders > 0 && !$isBlacklisted) {
            if ($returnRate >= 30) {
                $creditLimitReason = 'High return rate — no credit limit increase recommended.';
            } elseif ($deliveredOrders === 0) {
                $creditLimitReason = 'No successful deliveries yet — no recommendation.';
            } else {
                // Get last delivered order's COD amount
                $lastDelivered = Order::where(function ($q) use ($mobile, $stripped) {
                        $q->where('customer_phone', 'like', "%{$mobile}%")
                          ->orWhere('customer_phone', 'like', "%{$stripped}%");
                    })
                    ->where('status', 'delivered')
                    ->orderByDesc('created_at')
                    ->value('cod_amount');

                if ($lastDelivered) {
                    $recommendedCodLimit = round((float) $lastDelivered * (1 + $increasePct / 100));
                    $creditLimitReason   = "Based on last delivered order (LKR " . number_format((float)$lastDelivered, 0) . ") + {$increasePct}% increase.";
                }
            }
        }

        return response()->json([
            'found'            => true,
            'is_my_cx'         => $isMyCx,
            'is_blacklisted'   => $isBlacklisted,
            'name'             => $cx->name ?? $anyOrder?->customer_name,
            'address'          => $isMyCx ? ($cx->address ?? $myOrder->customer_address) : null,
            'city'             => $isMyCx ? ($cx->city ?? $myOrder->customer_city) : null,
            'district'         => $cx->district ?? $anyOrder?->customer_district,
            'phone_2'          => $isMyCx ? $myOrder->customer_phone_2 : null,
            'lead_source'      => $isMyCx ? $myOrder->lead_source : null,
            'remarks'          => $isMyCx ? $myOrder->dispatch_remarks : null,
            'total_orders'     => $totalOrders,
            'returned_orders'  => $returnedOrders,
            'delivered_orders' => $deliveredOrders,
            'return_rate'      => $returnRate,
            'blacklist_reason'      => $isBlacklisted ? "High return rate: {$returnedOrders} returns" : null,
            'recommended_cod_limit' => $recommendedCodLimit,
            'credit_limit_reason'   => $creditLimitReason,
            'credit_limit_increase_pct' => $increasePct,
            'recent_orders'    => $recentOrders->map(fn($order) => [
                'order_number'      => $order->order_number,
                'status'            => $order->status,
                'quantity'          => $order->quantity,
                'description'       => $order->product_description,
                'cod_amount'        => $order->cod_amount,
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
