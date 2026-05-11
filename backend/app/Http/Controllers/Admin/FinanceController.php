<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\CodPaymentEntry;
use App\Models\CreditTransaction;
use App\Models\Order;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class FinanceController extends Controller
{
    public function codReceived(Request $request): JsonResponse
    {
        return $this->list($request, 'received');
    }

    public function dashboard(): JsonResponse
    {
        $activeSellers   = User::where('role', 'seller')->where('status', 'active')->count();
        $totalSellers    = User::where('role', 'seller')->count();
        $codReceived     = (float) CodPaymentEntry::where('status', 'received')->sum('pay_amount');
        $codPending      = (float) CodPaymentEntry::where('status', 'pending')->sum('pay_amount');
        $codReceivedCnt  = CodPaymentEntry::where('status', 'received')->count();
        $codPendingCnt   = CodPaymentEntry::where('status', 'pending')->count();
        $totalCommission = (float) CodPaymentEntry::sum('cod_commission_amount');

        $latestCreditBuyers = CreditTransaction::where('type', 'purchase')
            ->orderByDesc('id')
            ->limit(10)
            ->with('user:id,name,business_name,mobile,client_id')
            ->get()
            ->map(fn ($t) => [
                'id'            => $t->id,
                'amount'        => $t->amount,
                'balance_after' => $t->balance_after,
                'created_at'    => optional($t->created_at)->toDateTimeString(),
                'user'          => $t->user,
            ]);

        $expiringCredits = CreditTransaction::where('type', 'purchase')
            ->where('expires_at', '>', now())
            ->where('expires_at', '<=', now()->addDays(30))
            ->where('remaining', '>', 0)
            ->orderBy('expires_at')
            ->limit(10)
            ->with('user:id,name,business_name,mobile,client_id')
            ->get()
            ->map(fn ($t) => [
                'id'         => $t->id,
                'remaining'  => $t->remaining,
                'expires_at' => optional($t->expires_at)->toDateTimeString(),
                'user'       => $t->user,
            ]);

        return response()->json([
            'active_sellers'      => $activeSellers,
            'total_sellers'       => $totalSellers,
            'cod_received'        => $codReceived,
            'cod_pending'         => $codPending,
            'cod_received_count'  => $codReceivedCnt,
            'cod_pending_count'   => $codPendingCnt,
            'total_commission'    => $totalCommission,
            'latest_credit_buyers' => $latestCreditBuyers,
            'expiring_credits'    => $expiringCredits,
        ]);
    }

    public function codPending(Request $request): JsonResponse
    {
        return $this->list($request, 'pending');
    }

    public function importReceived(Request $request): JsonResponse
    {
        return $this->import($request, 'received');
    }

    public function importPending(Request $request): JsonResponse
    {
        return $this->import($request, 'pending');
    }

    public function destroy(int $id): JsonResponse
    {
        CodPaymentEntry::findOrFail($id)->delete();

        return response()->json(['message' => 'Deleted']);
    }

    private function list(Request $request, string $status): JsonResponse
    {
        $q = CodPaymentEntry::with('seller:id,name,business_name,mobile')
            ->where('status', $status)
            ->orderByDesc('payment_date')
            ->orderByDesc('id');

        if ($request->filled('seller_id')) {
            $q->where('seller_id', (int) $request->seller_id);
        }
        if ($request->filled('from_date')) {
            $q->whereDate('payment_date', '>=', $request->from_date);
        }
        if ($request->filled('to_date')) {
            $q->whereDate('payment_date', '<=', $request->to_date);
        }
        if ($request->filled('waybill')) {
            $q->where('waybill_number', 'like', '%' . $request->waybill . '%');
        }

        $entries = $q->paginate((int) ($request->per_page ?? 25));

        $summaryBase = CodPaymentEntry::where('status', $status);
        if ($request->filled('seller_id')) {
            $summaryBase->where('seller_id', (int) $request->seller_id);
        }
        if ($request->filled('from_date')) {
            $summaryBase->whereDate('payment_date', '>=', $request->from_date);
        }
        if ($request->filled('to_date')) {
            $summaryBase->whereDate('payment_date', '<=', $request->to_date);
        }

        return response()->json([
            'data' => $entries->items(),
            'current_page' => $entries->currentPage(),
            'last_page' => $entries->lastPage(),
            'per_page' => $entries->perPage(),
            'total' => $entries->total(),
            'summary' => [
                'total_parcel_amount' => (float) $summaryBase->sum('parcel_amount'),
                'total_delivery_fee' => (float) $summaryBase->sum('delivery_fee'),
                'total_return_fee' => (float) $summaryBase->sum('return_fee'),
                'total_cod_commission' => (float) $summaryBase->sum('cod_commission_amount'),
                'total_sub_pay_amount' => (float) $summaryBase->sum('sub_pay_amount'),
                'total_pay_amount' => (float) $summaryBase->sum('pay_amount'),
                'total_previous_credit_balance' => (float) $summaryBase->sum('previous_credit_balance'),
            ],
        ]);
    }

    private function import(Request $request, string $status): JsonResponse
    {
        $data = $request->validate([
            'seller_id' => 'required|integer|exists:users,id',
            'rows' => 'required|array|min:1|max:5000',
            'rows.*' => 'required|array',
            'source_file' => 'nullable|string|max:255',
            'source_type' => 'nullable|in:excel,csv,manual,fardar_api',
            'replace_existing' => 'nullable|boolean',
        ]);

        if (!empty($data['replace_existing'])) {
            CodPaymentEntry::where('seller_id', (int) $data['seller_id'])->where('status', $status)->delete();
        }

        $inserted = 0;

        foreach ($data['rows'] as $row) {
            $normalized = $this->normalizeLedgerRow($row);
            $calculated = $this->calculateCodAmounts(
                $normalized['parcel_amount'],
                $normalized['delivery_fee'],
                $normalized['return_fee'],
                $normalized['cod_commission_fee_percent'],
                $normalized['previous_credit_balance']
            );

            $orderId = null;
            if (!empty($normalized['waybill_number'])) {
                $orderId = Order::where('seller_id', (int) $data['seller_id'])
                    ->where(function ($q) use ($normalized) {
                        $q->where('waybill_number', $normalized['waybill_number'])
                            ->orWhere('courier_waybill_id', $normalized['waybill_number']);
                    })
                    ->value('id');
            }

            CodPaymentEntry::create([
                'seller_id' => (int) $data['seller_id'],
                'order_id' => $orderId,
                'status' => $status,
                'payment_date' => $normalized['payment_date'],
                'courier_name' => $normalized['courier_name'],
                'waybill_number' => $normalized['waybill_number'],
                'order_number' => $normalized['order_number'],
                'customer_name' => $normalized['customer_name'],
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
                'meta' => [
                    'uploaded_via' => 'admin_finance',
                    'uploaded_at' => now()->toDateTimeString(),
                    'raw_row' => $row,
                ],
            ]);

            $inserted++;
        }

        return response()->json([
            'message' => 'COD payment entries imported successfully.',
            'count' => $inserted,
        ], 201);
    }

    private function normalizeLedgerRow(array $row): array
    {
        return [
            'payment_date' => $this->pickString($row, ['payment_date', 'date']),
            'courier_name' => $this->pickString($row, ['courier_name', 'deliver_name', 'courier']),
            'waybill_number' => $this->pickString($row, ['waybill_number', 'waybill', 'waybill_id']),
            'order_number' => $this->pickString($row, ['order_number', 'order_no', 'order']),
            'customer_name' => $this->pickString($row, ['customer_name', 'customer', 'recipient_name']),
            'parcel_amount' => $this->pickAmount($row, ['parcel_amount', 'parcel amount', 'total_parcel_amount', 'cod_amount', 'cod amount']),
            'delivery_fee' => $this->pickAmount($row, ['delivery_fee', 'delivery fee', 'total_delivery_fee', 'delivery_charge', 'delivery charge']),
            'return_fee' => $this->pickAmount($row, ['return_fee', 'return fee', 'total_return_fee', 'return_charge', 'return charge']),
            'cod_commission_fee_percent' => $this->pickAmount($row, ['cod_commission_fee_percent', 'cod commission %', 'commission_percent', 'cod_commission']),
            'previous_credit_balance' => $this->pickAmount($row, ['previous_credit_balance', 'previous credit balance', 'credit_balance', 'previous_balance']),
        ];
    }

    private function pickString(array $row, array $keys): ?string
    {
        foreach ($keys as $key) {
            if (array_key_exists($key, $row) && trim((string) $row[$key]) !== '') {
                return trim((string) $row[$key]);
            }
        }

        return null;
    }

    private function pickAmount(array $row, array $keys): float
    {
        foreach ($keys as $key) {
            if (!array_key_exists($key, $row)) {
                continue;
            }

            $raw = (string) $row[$key];
            $raw = str_replace([',', 'Rs', 'LKR', ' '], '', $raw);
            if ($raw === '') {
                continue;
            }

            return round((float) $raw, 2);
        }

        return 0.0;
    }

    private function calculateCodAmounts(
        float $parcelAmount,
        float $deliveryFee,
        float $returnFee,
        float $commissionPercent,
        float $previousCreditBalance
    ): array {
        $codCommissionAmount = (($parcelAmount - $deliveryFee) * $commissionPercent) / 100;
        $subPayAmount = $parcelAmount - ($deliveryFee + $returnFee + $codCommissionAmount);
        $payAmount = $subPayAmount - $previousCreditBalance;

        return [
            'cod_commission_amount' => round($codCommissionAmount, 2),
            'sub_pay_amount' => round($subPayAmount, 2),
            'pay_amount' => round($payAmount, 2),
        ];
    }
}
