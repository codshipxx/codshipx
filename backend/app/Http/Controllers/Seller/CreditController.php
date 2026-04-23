<?php

namespace App\Http\Controllers\Seller;

use App\Http\Controllers\Controller;
use App\Models\CreditPackage;
use App\Models\CreditTransaction;
use App\Models\PlatformSetting;
use App\Services\CreditService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;

class CreditController extends Controller
{
    public function __construct(private CreditService $creditService) {}

    /**
     * Return active credit batches (for FIFO expiry display).
     */
    public function batches(): JsonResponse
    {
        $batches = CreditTransaction::where('user_id', auth()->id())
            ->whereIn('type', ['free_assign', 'purchase'])
            ->where('remaining', '>', 0)
            ->where(fn($q) => $q->whereNull('expires_at')->orWhere('expires_at', '>', now()))
            ->orderByRaw('CASE WHEN expires_at IS NULL THEN 1 ELSE 0 END ASC')
            ->orderBy('expires_at', 'asc')
            ->get(['id', 'type', 'amount', 'remaining', 'expires_at', 'note', 'created_at']);

        return response()->json($batches);
    }

    /**
     * Return credit transaction history for the authenticated seller.
     */
    public function transactions(): JsonResponse
    {
        $txns = CreditTransaction::where('user_id', auth()->id())
            ->latest()
            ->paginate(30);

        return response()->json($txns);
    }

    /**
     * Return available credit packages from DB + credit settings.
     */
    public function packages(): JsonResponse
    {
        $packages = CreditPackage::active()->get()->map(fn($p) => [
            'id'              => $p->id,
            'name'            => $p->name,
            'label'           => $p->name,
            'credits'         => $p->credits,
            'bonus_credits'   => $p->bonus_credits,
            'total_credits'   => $p->total_credits,
            'price'           => (float) $p->price,
            'description'     => $p->description,
            'popular'         => $p->is_popular,
            'expiry_days'     => $p->expiry_days,
            'price_per_credit'=> $p->price_per_credit,
        ]);

        $settings = PlatformSetting::getAll([
            'free_credit_expiry_days'      => config('cod.free_credit_expiry_days', 7),
            'purchased_credit_expiry_days' => config('cod.purchased_credit_expiry_days', 90),
        ]);

        $merchantId     = config('cod.payhere_merchant_id');
        // Payment is enabled if merchant is configured — seller approval check is separate
        $sellerApproved  = auth()->user()?->isSellerApproved() ?? false;
        $merchantEnabled = !empty($merchantId);

        return response()->json([
            'packages'                     => $packages,
            'currency'                     => 'LKR',
            'payment_enabled'              => $merchantEnabled && $sellerApproved,
            'seller_approved'              => $sellerApproved,
            'free_credit_expiry_days'      => (int) ($settings['free_credit_expiry_days'] ?? 7),
            'purchased_credit_expiry_days' => (int) ($settings['purchased_credit_expiry_days'] ?? 90),
            'low_credit_threshold'         => config('cod.low_credit_threshold', 10),
            'payment_message'              => !$sellerApproved
                ? 'Your account must be approved by admin before you can purchase credits.'
                : (!$merchantEnabled
                    ? 'Online payment is not yet configured. Please contact admin to purchase credits.'
                    : null),
        ]);
    }

    /**
     * Initiate a PayHere payment for credit purchase.
     */
    public function initiatePayment(Request $request): JsonResponse
    {
        $merchantId     = config('cod.payhere_merchant_id');
        $merchantSecret = config('cod.payhere_merchant_secret');

        if (!$merchantId || !$merchantSecret) {
            return response()->json([
                'error'   => 'env_not_configured',
                'message' => 'Payment gateway is not configured. Please contact admin to purchase credits.',
            ], 503);
        }

        $data    = $request->validate(['package_id' => 'required']);

        if (!$request->user()->isSellerApproved()) {
            return response()->json(['message' => 'Your account must be approved before purchasing credits.'], 403);
        }
        $package = CreditPackage::where('is_active', true)->find($data['package_id']);

        if (!$package) {
            return response()->json(['message' => 'Invalid or inactive package.'], 422);
        }

        $seller   = $request->user();
        $orderId  = 'CRED-' . $seller->id . '-' . time();
        $amount   = number_format($package->price, 2, '.', '');
        $currency = 'LKR';

        $secretHash = strtoupper(md5($merchantSecret));
        $hash       = strtoupper(md5($merchantId . $orderId . $amount . $currency . $secretHash));

        $sandbox  = config('cod.payhere_sandbox', true);
        $frontUrl = config('cod.frontend_url');

        return response()->json([
            'merchant_id' => $merchantId,
            'order_id'    => $orderId,
            'items'       => $package->total_credits . ' Credits (' . $package->name . ')',
            'amount'      => $amount,
            'currency'    => $currency,
            'hash'        => $hash,
            'first_name'  => $seller->name,
            'last_name'   => '',
            'email'       => $seller->email ?? 'noreply@codshipx.com',
            'phone'       => $seller->mobile ?? '',
            'address'     => 'Sri Lanka',
            'city'        => 'Colombo',
            'country'     => 'Sri Lanka',
            'return_url'  => $frontUrl . '/seller/credits?payment=success',
            'cancel_url'  => $frontUrl . '/seller/credits?payment=cancelled',
            'notify_url'  => url('/api/seller/credits/payment/notify'),
            'sandbox'     => $sandbox,
            'payhere_url' => $sandbox
                ? 'https://sandbox.payhere.lk/pay/checkout'
                : 'https://www.payhere.lk/pay/checkout',
            // Pass expiry_days so notify can use it
            'package_id'  => $package->id,
        ]);
    }

    /**
     * PayHere server-to-server payment notification.
     * Route: POST /api/seller/credits/payment/notify  (no auth middleware)
     */
    public function paymentNotify(Request $request): \Illuminate\Http\Response
    {
        $merchantId     = config('cod.payhere_merchant_id');
        $merchantSecret = config('cod.payhere_merchant_secret');

        if (!$merchantId || !$merchantSecret) {
            Log::error('PayHere notify: merchant not configured');
            return response('MERCHANT_NOT_CONFIGURED', 500);
        }

        $data = $request->all();
        Log::info('PayHere notify received', $data);

        // Verify PayHere MD5 signature
        $localHash = strtoupper(md5(
            $merchantId .
            $data['order_id'] .
            $data['payhere_amount'] .
            $data['payhere_currency'] .
            $data['status_code'] .
            strtoupper(md5($merchantSecret))
        ));

        if ($localHash !== ($data['md5sig'] ?? '')) {
            Log::warning('PayHere notify: invalid signature');
            return response('INVALID_SIGNATURE', 400);
        }

        if (($data['status_code'] ?? '') != '2') {
            return response('STATUS_NOT_SUCCESS', 200);
        }

        // Idempotency check
        if (CreditTransaction::where('reference', $data['order_id'])->where('type', 'purchase')->exists()) {
            return response('OK', 200);
        }

        // order_id format: CRED-{userId}-{timestamp}
        $parts  = explode('-', $data['order_id']);
        $userId = isset($parts[1]) ? (int) $parts[1] : null;

        if (!$userId) {
            Log::error('PayHere notify: invalid order_id ' . $data['order_id']);
            return response('INVALID_ORDER_ID', 400);
        }

        $user = \App\Models\User::find($userId);
        if (!$user) {
            return response('USER_NOT_FOUND', 400);
        }

        $paidAmount = (float) $data['payhere_amount'];

        // Match package by amount
        $package = CreditPackage::where('is_active', true)
            ->where('price', '<=', $paidAmount)
            ->orderByDesc('price')
            ->first();

        if (!$package) {
            Log::error("PayHere notify: no package for amount {$paidAmount}");
            return response('INVALID_AMOUNT', 400);
        }

        $settings   = PlatformSetting::getAll(['purchased_credit_expiry_days' => config('cod.purchased_credit_expiry_days', 90)]);
        $expiryDays = (int) ($settings['purchased_credit_expiry_days'] ?? $package->expiry_days ?? 90);

        $this->creditService->assignPurchasedCredits(
            $user,
            $package->total_credits,
            $data['order_id'],
            "Purchased via PayHere | {$package->name} | LKR {$paidAmount}",
            $expiryDays
        );

        Log::info("PayHere: {$package->total_credits} credits → user {$userId} (expires in {$expiryDays} days)");

        return response('OK', 200);
    }
}
