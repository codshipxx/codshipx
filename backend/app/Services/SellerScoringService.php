<?php

namespace App\Services;

use App\Models\Badge;
use App\Models\SellerScore;
use App\Models\User;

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

        $sellerScore = SellerScore::updateOrCreate(
            ['user_id' => $seller->id],
            [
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
            ]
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
        $level = 'none';

        if ($seller->isKycApproved()) {
            $level = 'verified';
        }

        if ($totalOrders >= Badge::$thresholds['elite'] && $score >= 90) {
            $level = 'elite';
        } elseif ($totalOrders >= Badge::$thresholds['top_seller'] && $score >= 80) {
            $level = 'top_seller';
        } elseif ($totalOrders >= Badge::$thresholds['trusted'] && $score >= 70) {
            $level = 'trusted';
        }

        Badge::updateOrCreate(
            ['user_id' => $seller->id],
            [
                'level'             => $level,
                'order_milestone'   => $totalOrders,
                'level_achieved_at' => now(),
            ]
        );
    }
}
