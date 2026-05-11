<?php

namespace App\Services;

use App\Models\CustomerReview;
use App\Models\Order;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Support\Facades\Schema;

class SellerTrustScoreService
{
    private const BASE_SCORE = 100;

    /**
     * Complaint types with exact Phase 1 deductions.
     */
    private const COMPLAINT_RULES = [
        'wrong_product' => ['label' => 'Wrong Product', 'deduction' => 10],
        'poor_quality' => ['label' => 'Poor Quality', 'deduction' => 10],
        'damaged_item' => ['label' => 'Damaged Item', 'deduction' => 8],
        'fake_advertisement' => ['label' => 'Fake Advertisement', 'deduction' => 15],
        'wrong_size_color' => ['label' => 'Wrong Size / Color Sent', 'deduction' => 6],
        'phone_not_working' => ['label' => 'Phone Number Not Working', 'deduction' => 5],
    ];

    public function calculate(User $seller): array
    {
        $now = now();

        $hasComplaintType = Schema::hasColumn('customer_reviews', 'complaint_type');

        $verifiedComplaints = CustomerReview::query()
            ->where('seller_id', $seller->id)
            ->where('type', 'complaint')
            ->whereIn('status', ['reviewed', 'resolved'])
            ->get($hasComplaintType ? ['id', 'cx_mobile', 'message', 'complaint_type'] : ['id', 'cx_mobile', 'message']);

        $complaintBreakdown = [];
        foreach (array_keys(self::COMPLAINT_RULES) as $key) {
            $complaintBreakdown[$key] = 0;
        }

        foreach ($verifiedComplaints as $complaint) {
            $kind = $this->mapComplaintType($complaint->complaint_type ?? null, (string) $complaint->message);
            if ($kind) {
                $complaintBreakdown[$kind]++;
            }
        }

        $complaintDeductions = 0;
        foreach (self::COMPLAINT_RULES as $key => $rule) {
            $complaintDeductions += ($complaintBreakdown[$key] ?? 0) * $rule['deduction'];
        }

        $accountAgeBonus = $this->accountAgeBonus($seller->created_at, $now);

        $completedOrders = (int) Order::query()
            ->where('seller_id', $seller->id)
            ->where('status', 'delivered')
            ->count();

        $orderVolumeBonus = $this->orderVolumeBonus($completedOrders);

        $rawScore = self::BASE_SCORE - $complaintDeductions + $accountAgeBonus + $orderVolumeBonus;
        $finalScore = max(0, min(100, $rawScore));

        $category = $this->scoreCategory($finalScore);

        $phoneComplaintCount = (int) ($complaintBreakdown['phone_not_working'] ?? 0);
        $phoneComplaintDistinctCx = (int) CustomerReview::query()
            ->where('seller_id', $seller->id)
            ->where('type', 'complaint')
            ->whereIn('status', ['reviewed', 'resolved'])
            ->where(function ($q) {
                $q->where('message', 'like', '%phone%')
                    ->orWhere('message', 'like', '%number not working%')
                    ->orWhere('message', 'like', '%cannot call%')
                    ->orWhere('message', 'like', '%unreachable%');
            })
            ->distinct('cx_mobile')
            ->count('cx_mobile');

        return [
            'base_score' => self::BASE_SCORE,
            'final_score' => $finalScore,
            'complaint_deductions' => $complaintDeductions,
            'account_age_bonus' => $accountAgeBonus,
            'order_volume_bonus' => $orderVolumeBonus,
            'completed_orders' => $completedOrders,
            'total_verified_complaints' => (int) $verifiedComplaints->count(),
            'complaint_breakdown' => $this->formatBreakdown($complaintBreakdown),
            'category' => $category,
            'automatic_actions' => [
                'manual_review_required' => ($complaintBreakdown['fake_advertisement'] ?? 0) > 0,
                'phone_verification_check_required' => $phoneComplaintDistinctCx >= 3,
                'warning_notification_required' => $finalScore < 60,
                'cod_restriction_review_required' => $finalScore < 50,
                'phone_not_working_complaints' => $phoneComplaintCount,
                'phone_not_working_distinct_customers' => $phoneComplaintDistinctCx,
            ],
        ];
    }

    private function mapComplaintType(?string $complaintType, string $message): ?string
    {
        if ($complaintType && array_key_exists($complaintType, self::COMPLAINT_RULES)) {
            return $complaintType;
        }

        $m = strtolower(trim($message));

        if ($m === '') {
            return null;
        }

        if (str_contains($m, 'fake') && str_contains($m, 'advert')) {
            return 'fake_advertisement';
        }

        if (
            str_contains($m, 'phone') &&
            (
                str_contains($m, 'not work') ||
                str_contains($m, 'unreachable') ||
                str_contains($m, 'cannot call') ||
                str_contains($m, 'no answer') ||
                str_contains($m, 'invalid number')
            )
        ) {
            return 'phone_not_working';
        }

        if (str_contains($m, 'wrong product')) {
            return 'wrong_product';
        }

        if (str_contains($m, 'poor quality') || str_contains($m, 'bad quality')) {
            return 'poor_quality';
        }

        if (str_contains($m, 'damaged')) {
            return 'damaged_item';
        }

        if (
            str_contains($m, 'wrong size') ||
            str_contains($m, 'wrong color') ||
            str_contains($m, 'wrong colour')
        ) {
            return 'wrong_size_color';
        }

        // Fallback: generic complaint mapped to poor quality for Phase 1 (conservative).
        return 'poor_quality';
    }

    private function accountAgeBonus(?Carbon $createdAt, Carbon $now): int
    {
        if (!$createdAt) {
            return 0;
        }

        $months = $createdAt->diffInMonths($now);

        return match (true) {
            $months >= 24 => 10,
            $months >= 12 => 7,
            $months >= 6  => 5,
            $months >= 3  => 3,
            default       => 0,
        };
    }

    private function orderVolumeBonus(int $completedOrders): int
    {
        return match (true) {
            $completedOrders >= 5000 => 15,
            $completedOrders >= 2000 => 10,
            $completedOrders >= 1000 => 7,
            $completedOrders >= 500  => 5,
            $completedOrders >= 100  => 3,
            default                  => 0,
        };
    }

    private function scoreCategory(int $score): string
    {
        return match (true) {
            $score >= 90 => 'Trusted Seller',
            $score >= 80 => 'Good Seller',
            $score >= 70 => 'Average Seller',
            $score >= 60 => 'Warning Seller',
            default      => 'Risk Seller',
        };
    }

    private function formatBreakdown(array $counts): array
    {
        $items = [];
        foreach (self::COMPLAINT_RULES as $key => $rule) {
            $count = (int) ($counts[$key] ?? 0);
            $items[] = [
                'key' => $key,
                'label' => $rule['label'],
                'count' => $count,
                'deduction_per_case' => $rule['deduction'],
                'total_deduction' => $count * $rule['deduction'],
            ];
        }

        return $items;
    }
}
