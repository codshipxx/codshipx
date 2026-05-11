<?php

namespace App\Services;

use App\Models\Badge;
use App\Models\SellerScore;
use App\Models\User;
use Illuminate\Support\Facades\Schema;

class SellerScoringService
{
    /**
     * Recalculate seller score based on order statistics.
     */
    public function recalculate(User $seller): SellerScore
    {
        $orders    = $seller->orders()->whereNotIn('status', ['pending', 'cancelled'])->get();
        $total     = $orders->count();
        $delivered = $orders->where('status', 'delivered')->count();
        $returned  = $orders->where('status', 'returned')->count();
        $failed    = $orders->where('status', 'failed')->count();
        $fake      = $orders->where('is_fake', true)->count();

        $deliveryRate = $total > 0 ? ($delivered / $total) * 100 : 0;
        $returnRate   = $total > 0 ? ($returned / $total) * 100 : 0;

        // Score formula (0-100)
        $score = $this->calculateScore($deliveryRate, $returnRate, $fake, $total);

        $rating = match (true) {
            $score >= config('cod.warning_score_threshold', 60) => 'good',
            $score >= config('cod.suspend_score_threshold', 30) => 'warning',
            default => 'suspended',
        };

        $payload = [
            'total_orders'     => $total,
            'delivered_orders' => $delivered,
            'returned_orders'  => $returned,
            'failed_orders'    => $failed,
            'fake_orders'      => $fake,
            'delivery_rate'    => round($deliveryRate, 2),
            'return_rate'      => round($returnRate, 2),
            'score'            => round($score, 2),
            'rating'           => $rating,
            'last_calculated_at' => now(),
        ];

        if (Schema::hasColumn('seller_scores', 'total_score')) {
            $payload['total_score'] = round($score, 2);
        }

        $sellerScore = SellerScore::updateOrCreate(
            ['user_id' => $seller->id],
            $payload
        );

        // Auto-suspend if rating is suspended
        if ($rating === 'suspended' && $seller->status === 'active') {
            $seller->update(['status' => 'suspended']);
        }

        // Update badge
        $this->updateBadge($seller, $total, $score);

        return $sellerScore;
    }

    private function calculateScore(float $deliveryRate, float $returnRate, int $fakeOrders, int $total): float
    {
        $deliveryWeight = (float) config('cod.score_delivery_weight', 40);
        $returnWeight   = (float) config('cod.score_return_weight', 30);
        $fakeWeight     = (float) config('cod.score_fake_order_weight', 30);

        $deliveryScore = ($deliveryRate / 100) * $deliveryWeight;
        $returnScore   = ((100 - $returnRate) / 100) * $returnWeight;
        $fakePenalty   = $total > 0 ? min(($fakeOrders / $total) * $fakeWeight * 3, $fakeWeight) : 0;
        $fakeScore     = $fakeWeight - $fakePenalty;

        return max(0, min(100, $deliveryScore + $returnScore + $fakeScore));
    }

    private function updateBadge(User $seller, int $totalOrders, float $score): void
    {
        $existing = Badge::firstOrNew(['user_id' => $seller->id]);

        // Admin-controlled promoted badges must never be auto-downgraded or auto-assigned.
        if (in_array($existing->level, ['top_seller', 'elite'], true)) {
            $existing->order_milestone = $totalOrders;
            if (!$existing->level_achieved_at) {
                $existing->level_achieved_at = now();
            }
            $existing->save();
            return;
        }

        $level = 'none';
        if ($seller->isKycApproved()) {
            $level = $score >= 70 ? 'trusted' : 'verified';
        }

        $existing->level = $level;
        $existing->order_milestone = $totalOrders;
        $existing->level_achieved_at = now();
        $existing->save();
    }
}
