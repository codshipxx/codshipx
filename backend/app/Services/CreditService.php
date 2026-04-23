<?php

namespace App\Services;

use App\Models\Credit;
use App\Models\CreditTransaction;
use App\Models\User;
use Illuminate\Support\Facades\DB;

class CreditService
{
    /**
     * Assign free credits (admin action or approval bonus).
     * Expires in free_credit_expiry_days (default 7).
     */
    public function assignFreeCredits(User $user, int $amount, string $note = '', ?int $adminId = null, ?int $expiryDays = null): Credit
    {
        return DB::transaction(function () use ($user, $amount, $note, $adminId, $expiryDays) {
            $days    = $expiryDays ?? (int) config('cod.free_credit_expiry_days', 7);
            $expires = $days > 0 ? now()->addDays($days) : null;

            $credit = Credit::firstOrCreate(['user_id' => $user->id], ['balance' => 0]);
            $before = $credit->balance;
            $credit->increment('balance', $amount);
            $credit->refresh();

            CreditTransaction::create([
                'user_id'        => $user->id,
                'amount'         => $amount,
                'type'           => 'free_assign',
                'note'           => $note ?: 'Free credits assigned by admin',
                'performed_by'   => $adminId,
                'balance_before' => $before,
                'balance_after'  => $credit->balance,
                'expires_at'     => $expires,
                'remaining'      => $amount,
            ]);

            return $credit;
        });
    }

    /**
     * Assign purchased credits (PayHere payment).
     * Expires in expiry_days (default 90).
     */
    public function assignPurchasedCredits(User $user, int $credits, string $reference, string $note = '', int $expiryDays = 90): Credit
    {
        return DB::transaction(function () use ($user, $credits, $reference, $note, $expiryDays) {
            $expires = $expiryDays > 0 ? now()->addDays($expiryDays) : null;

            $credit = Credit::firstOrCreate(['user_id' => $user->id], ['balance' => 0]);
            $before = $credit->balance;
            $credit->increment('balance', $credits);
            $credit->refresh();

            CreditTransaction::create([
                'user_id'        => $user->id,
                'amount'         => $credits,
                'type'           => 'purchase',
                'reference'      => $reference,
                'note'           => $note,
                'balance_before' => $before,
                'balance_after'  => $credit->balance,
                'expires_at'     => $expires,
                'remaining'      => $credits,
            ]);

            return $credit;
        });
    }

    /**
     * Deduct 1 credit for an order.
     * Uses FIFO: consumes from the soonest-expiring batch first.
     */
    public function deductForOrder(User $user, string $orderNumber): bool
    {
        return DB::transaction(function () use ($user, $orderNumber) {
            $credit = Credit::where('user_id', $user->id)->lockForUpdate()->first();

            if (!$credit || $credit->balance < 1) {
                return false;
            }

            $before = $credit->balance;
            $credit->decrement('balance', 1);
            $credit->refresh();

            // FIFO: reduce remaining from the soonest-expiring active batch
            $this->consumeFromBatch($user->id, 1);

            CreditTransaction::create([
                'user_id'        => $user->id,
                'amount'         => -1,
                'type'           => 'order_deduction',
                'reference'      => $orderNumber,
                'note'           => "Credit deducted for order: {$orderNumber}",
                'balance_before' => $before,
                'balance_after'  => $credit->balance,
            ]);

            return true;
        });
    }

    /**
     * Refund 1 credit (order cancelled).
     * Adds back to the most recent active batch (or creates a new one with no expiry).
     */
    public function refundCredit(User $user, string $orderNumber, string $reason = ''): void
    {
        DB::transaction(function () use ($user, $orderNumber, $reason) {
            $credit = Credit::firstOrCreate(['user_id' => $user->id], ['balance' => 0]);
            $before = $credit->balance;
            $credit->increment('balance', 1);
            $credit->refresh();

            // Add back to most recent non-expired batch
            $batch = CreditTransaction::where('user_id', $user->id)
                ->whereIn('type', ['free_assign', 'purchase'])
                ->where(fn($q) => $q->whereNull('expires_at')->orWhere('expires_at', '>', now()))
                ->orderByDesc('created_at')
                ->lockForUpdate()
                ->first();

            if ($batch) {
                $batch->increment('remaining', 1);
            }

            CreditTransaction::create([
                'user_id'        => $user->id,
                'amount'         => 1,
                'type'           => 'refund',
                'reference'      => $orderNumber,
                'note'           => $reason ?: "Credit refunded for cancelled order: {$orderNumber}",
                'balance_before' => $before,
                'balance_after'  => $credit->balance,
            ]);
        });
    }

    /**
     * Assign KYC approval bonus credits (once per seller).
     */
    public function assignApprovalCredits(User $user, ?int $adminId = null): Credit
    {
        $amount = (int) config('cod.seller_approval_free_credits', 20);

        if ($amount <= 0) {
            return Credit::firstOrCreate(['user_id' => $user->id], ['balance' => 0]);
        }

        $existing = CreditTransaction::where('user_id', $user->id)
            ->where('type', 'free_assign')
            ->where('reference', 'seller_approval_bonus')
            ->exists();

        if ($existing) {
            return Credit::firstOrCreate(['user_id' => $user->id], ['balance' => 0]);
        }

        $days    = (int) config('cod.free_credit_expiry_days', 7);
        $expires = $days > 0 ? now()->addDays($days) : null;

        return DB::transaction(function () use ($user, $amount, $adminId, $expires) {
            $credit = Credit::firstOrCreate(['user_id' => $user->id], ['balance' => 0]);
            $before = $credit->balance;
            $credit->increment('balance', $amount);
            $credit->refresh();

            CreditTransaction::create([
                'user_id'        => $user->id,
                'amount'         => $amount,
                'type'           => 'free_assign',
                'reference'      => 'seller_approval_bonus',
                'note'           => 'Seller approval bonus credits',
                'performed_by'   => $adminId,
                'balance_before' => $before,
                'balance_after'  => $credit->balance,
                'expires_at'     => $expires,
                'remaining'      => $amount,
            ]);

            return $credit;
        });
    }

    /**
     * Expire overdue credit batches.
     * Only deducts what's still remaining in each expired batch — not the original amount.
     * Run daily via scheduler.
     */
    public function expireOverdueCredits(): int
    {
        // Find all expired batches that still have remaining credits
        $expired = CreditTransaction::whereIn('type', ['free_assign', 'purchase'])
            ->whereNotNull('expires_at')
            ->where('expires_at', '<', now())
            ->where('remaining', '>', 0)
            ->get();

        $count = 0;

        foreach ($expired as $txn) {
            DB::transaction(function () use ($txn, &$count) {
                // Re-lock the row
                $txn = CreditTransaction::where('id', $txn->id)
                    ->where('remaining', '>', 0)
                    ->lockForUpdate()
                    ->first();

                if (!$txn) return;

                $deduct = $txn->remaining; // Only deduct what's still unconsumed

                $credit = Credit::where('user_id', $txn->user_id)->lockForUpdate()->first();
                if (!$credit) return;

                $actualDeduct = min($deduct, $credit->balance);
                if ($actualDeduct <= 0) {
                    $txn->update(['remaining' => 0]);
                    return;
                }

                $before = $credit->balance;
                $credit->decrement('balance', $actualDeduct);
                $credit->refresh();

                CreditTransaction::create([
                    'user_id'        => $txn->user_id,
                    'amount'         => -$actualDeduct,
                    'type'           => 'adjustment',
                    'reference'      => 'expiry:' . $txn->id,
                    'note'           => 'Credits expired (' . ($txn->type === 'free_assign' ? 'free trial' : 'purchased') . ')',
                    'balance_before' => $before,
                    'balance_after'  => $credit->balance,
                ]);

                // Mark batch as fully consumed
                $txn->update(['remaining' => 0]);
                $count++;
            });
        }

        return $count;
    }

    public function getBalance(User $user): int
    {
        return Credit::where('user_id', $user->id)->value('balance') ?? 0;
    }

    public function hasSufficientCredits(User $user, int $required = 1): bool
    {
        return $this->getBalance($user) >= $required;
    }

    public function initializeWallet(User $user): Credit
    {
        return Credit::firstOrCreate(['user_id' => $user->id], ['balance' => 0]);
    }

    /**
     * FIFO: consume `$amount` credits from the soonest-expiring active batches.
     */
    private function consumeFromBatch(int $userId, int $amount): void
    {
        // Get active batches ordered by soonest expiry first (nulls last = never expire)
        $batches = CreditTransaction::where('user_id', $userId)
            ->whereIn('type', ['free_assign', 'purchase'])
            ->where('remaining', '>', 0)
            ->where(fn($q) => $q->whereNull('expires_at')->orWhere('expires_at', '>', now()))
            ->orderByRaw('CASE WHEN expires_at IS NULL THEN 1 ELSE 0 END ASC')
            ->orderBy('expires_at', 'asc')
            ->lockForUpdate()
            ->get();

        $left = $amount;

        foreach ($batches as $batch) {
            if ($left <= 0) break;

            $consume = min($batch->remaining, $left);
            $batch->decrement('remaining', $consume);
            $left -= $consume;
        }
    }
}
