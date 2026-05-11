<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Mail\KycApprovedMail;
use App\Mail\KycRejectedMail;
use App\Models\BroadcastNotification;
use App\Models\KycVerification;
use App\Models\SellerCourierAccount;
use App\Services\CreditService;
use App\Services\SmsService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;

class KycController extends Controller
{
    public function __construct(
        private CreditService $creditService,
        private SmsService $smsService
    ) {}

    public function index(Request $request): JsonResponse
    {
        $query = KycVerification::with(['user.courierAccount', 'reviewer'])->latest();

        if ($request->status) {
            $query->where('status', $request->status);
        }

        return response()->json($query->paginate(20));
    }

    public function approve(Request $request, int $id): JsonResponse
    {
        $data = $request->validate([
            'courier_name' => 'nullable|string|max:150',
            'courier_client_id' => 'required|string|max:100',
            'courier_api_key' => 'required|string|max:255',
            'courier_api_secret' => 'nullable|string|max:255',
            'reverse_api_url' => 'nullable|url|max:255',
            'website_url' => 'nullable|url|max:255',
        ]);

        $reverseApiUrl = $this->normalizeUrl($data['reverse_api_url'] ?? null);
        if ($this->isWebhookEndpointUrl($reverseApiUrl)) {
            return response()->json([
                'message' => 'Reverse API URL cannot be the courier webhook URL. Please use the Fardar finance reverse API endpoint URL.',
            ], 422);
        }

        $websiteUrl = $this->normalizeUrl($data['website_url'] ?? null);

        $kyc = KycVerification::with('user')->findOrFail($id);

        if (!$kyc->user) {
            return response()->json(['message' => 'The seller account linked to this KYC submission no longer exists.'], 422);
        }

        if (method_exists($kyc->user, 'trashed') && $kyc->user->trashed()) {
            return response()->json(['message' => 'This seller account has been deleted. Restore the seller account before approving KYC.'], 422);
        }

        if ($kyc->status === 'approved') {
            return response()->json(['message' => 'KYC is already approved.'], 422);
        }

        if (
            !$kyc->id_photo_front ||
            !$kyc->id_photo_back ||
            !$kyc->selfie_photo ||
            !$kyc->business_reg_doc ||
            !$kyc->business_name ||
            !$kyc->product_category ||
            !$kyc->products_selling
        ) {
            return response()->json(['message' => 'KYC cannot be approved until all required documents are present.'], 422);
        }

        try {
            DB::transaction(function () use ($kyc, $request, $data) {
                $kyc->update([
                    'status' => 'approved',
                    'rejection_reason' => null,
                    'reviewed_by' => $request->user()->id,
                    'reviewed_at' => now(),
                ]);

                SellerCourierAccount::updateOrCreate(
                    ['user_id' => $kyc->user_id],
                    [
                        'courier_name' => $data['courier_name'] ?: 'Fardar Express Domestic (PVT) LTD',
                        'client_id' => trim($data['courier_client_id']),
                        'api_key' => trim($data['courier_api_key']),
                        'api_secret' => isset($data['courier_api_secret']) ? trim((string) $data['courier_api_secret']) : null,
                        'reverse_api_url' => $reverseApiUrl,
                        'website_url' => $websiteUrl,
                        'is_active' => true,
                        'approved_by' => $request->user()->id,
                        'approved_at' => now(),
                    ]
                );

                $kyc->user->update([
                    'seller_approved_at' => now(),
                    'status' => 'active',
                ]);

                $kyc->user->badge()->updateOrCreate(
                    ['user_id' => $kyc->user_id],
                    ['level' => 'verified', 'level_achieved_at' => now()]
                );

                $this->creditService->assignApprovalCredits($kyc->user, $request->user()->id);
            });
        } catch (\Throwable $e) {
            Log::error('KYC approval failed', [
                'kyc_id' => $kyc->id,
                'user_id' => $kyc->user_id,
                'reviewed_by' => $request->user()?->id,
                'message' => $e->getMessage(),
            ]);

            return response()->json([
                'message' => 'KYC approval failed: ' . $e->getMessage(),
            ], 500);
        }

        BroadcastNotification::create([
            'created_by' => (int) $request->user()->id,
            'title' => 'KYC Approved',
            'message' => 'Your KYC submission has been approved. You can now access your full seller account from desktop and mobile devices.',
            'type' => 'success',
            'audience' => 'seller',
            'target_user_id' => (int) $kyc->user_id,
        ]);

        Log::info('KYC APPROVED SUCCESSFULLY', [
            'kyc_id'        => $kyc->id,
            'seller_id'     => $kyc->user_id,
            'seller_email'  => $kyc->user->email ?? '—',
            'seller_name'   => $kyc->user->name ?? '—',
            'approved_by'   => $request->user()->name ?? $request->user()->id,
            'approved_at'   => now()->toDateTimeString(),
        ]);

        // Send approval email
        if ($kyc->user->email) {
            try {
                Mail::to($kyc->user->email)->send(new KycApprovedMail($kyc->user));
            } catch (\Exception $e) {
                \Log::warning('KYC approved email failed: ' . $e->getMessage());
            }
        }

        $this->sendKycStatusSms(
            $kyc->user->mobile,
            'Your KYC is approved. Your seller account is now active on CodshipX.'
        );

        return response()->json([
            'message' => 'KYC approved and courier credentials saved successfully.',
            'approval_bonus' => config('cod.seller_approval_free_credits', 20),
        ]);
    }

    public function updateCourierAccount(Request $request, int $id): JsonResponse
    {
        $data = $request->validate([
            'courier_name' => 'required|string|max:150',
            'courier_client_id' => 'nullable|string|max:100',
            'courier_api_key' => 'nullable|string|max:255',
            'courier_api_secret' => 'nullable|string|max:255',
            'reverse_api_url' => 'nullable|url|max:255',
            'website_url' => 'nullable|url|max:255',
            'is_active' => 'required|boolean',
        ]);

        $kyc = KycVerification::with('user')->findOrFail($id);

        if (!$kyc->user) {
            return response()->json(['message' => 'The seller account linked to this KYC submission no longer exists.'], 422);
        }

        if (method_exists($kyc->user, 'trashed') && $kyc->user->trashed()) {
            return response()->json(['message' => 'This seller account has been deleted. Restore the seller account before updating courier credentials.'], 422);
        }

        $account = SellerCourierAccount::firstOrNew(['user_id' => $kyc->user_id]);
        $nextClientId = !empty($data['courier_client_id']) ? trim($data['courier_client_id']) : $account->client_id;
        $nextApiKey = !empty($data['courier_api_key']) ? trim($data['courier_api_key']) : $account->api_key;
        $reverseApiUrl = array_key_exists('reverse_api_url', $data)
            ? $this->normalizeUrl($data['reverse_api_url'] ?? null)
            : $account->reverse_api_url;

        if ($this->isWebhookEndpointUrl($reverseApiUrl)) {
            return response()->json([
                'message' => 'Reverse API URL cannot be the courier webhook URL. Please use the Fardar finance reverse API endpoint URL.',
            ], 422);
        }

        $websiteUrl = array_key_exists('website_url', $data)
            ? $this->normalizeUrl($data['website_url'] ?? null)
            : $account->website_url;

        if (!$nextClientId || !$nextApiKey) {
            return response()->json(['message' => 'Courier client ID and API key are required the first time credentials are saved.'], 422);
        }

        $account->courier_name = trim($data['courier_name']);
        if (!empty($data['courier_client_id'])) {
            $account->client_id = trim($data['courier_client_id']);
        }
        if (!empty($data['courier_api_key'])) {
            $account->api_key = trim($data['courier_api_key']);
        }
        if (array_key_exists('courier_api_secret', $data) && $data['courier_api_secret'] !== null && $data['courier_api_secret'] !== '') {
            $account->api_secret = trim((string) $data['courier_api_secret']);
        }
        if (array_key_exists('reverse_api_url', $data)) {
            $account->reverse_api_url = $reverseApiUrl;
        }
        if (array_key_exists('website_url', $data)) {
            $account->website_url = $websiteUrl;
        }
        $account->is_active = (bool) $data['is_active'];
        $account->approved_by = $request->user()->id;
        $account->approved_at = now();
        $account->save();

        if ($kyc->status === 'approved') {
            $kyc->user->update([
                'seller_approved_at' => $account->is_active ? ($kyc->user->seller_approved_at ?? now()) : null,
            ]);
        }

        return response()->json([
            'message' => 'Courier credentials updated successfully.',
            'courier_account' => $account->fresh(),
        ]);
    }

    private function normalizeUrl(?string $value): ?string
    {
        $value = trim((string) $value);
        return $value === '' ? null : $value;
    }

    private function isWebhookEndpointUrl(?string $url): bool
    {
        if (!$url) {
            return false;
        }

        $path = strtolower((string) parse_url($url, PHP_URL_PATH));
        if ($path === '') {
            return false;
        }

        return str_contains($path, '/api/webhook/courier') || str_contains($path, '/webhook/courier');
    }

    public function reject(Request $request, int $id): JsonResponse
    {
        $data = $request->validate([
            'reason' => 'required|string|max:500',
        ]);

        $kyc = KycVerification::findOrFail($id);

        $kyc->load('user');

        if (!$kyc->user) {
            return response()->json(['message' => 'The seller account linked to this KYC submission no longer exists.'], 422);
        }

        if (method_exists($kyc->user, 'trashed') && $kyc->user->trashed()) {
            return response()->json(['message' => 'This seller account has been deleted. Restore the seller account before rejecting KYC.'], 422);
        }

        if ($kyc->status === 'approved') {
            return response()->json(['message' => 'Approved KYC records cannot be rejected directly. Ask the seller to resubmit if changes are needed.'], 422);
        }

        if ($kyc->status === 'rejected') {
            return response()->json(['message' => 'KYC is already rejected.'], 422);
        }

        $kyc->update([
            'status'           => 'rejected',
            'rejection_reason' => $data['reason'],
            'reviewed_by'      => $request->user()->id,
            'reviewed_at'      => now(),
        ]);

        $kyc->user->update(['seller_approved_at' => null]);
        SellerCourierAccount::where('user_id', $kyc->user_id)->update(['is_active' => false]);

        BroadcastNotification::create([
            'created_by' => (int) $request->user()->id,
            'title' => 'KYC Rejected',
            'message' => 'Your KYC submission was rejected. Reason: ' . $data['reason'] . ' Please update and resubmit your documents.',
            'type' => 'warning',
            'audience' => 'seller',
            'target_user_id' => (int) $kyc->user_id,
        ]);

        // Send rejection email
        if ($kyc->user->email) {
            try {
                Mail::to($kyc->user->email)->send(new KycRejectedMail($kyc->user, $data['reason']));
            } catch (\Exception $e) {
                \Log::warning('KYC rejected email failed: ' . $e->getMessage());
            }
        }

        $this->sendKycStatusSms(
            $kyc->user->mobile,
            'Your KYC was rejected. Reason: ' . $data['reason'] . ' Please update and resubmit your documents.'
        );

        return response()->json(['message' => 'KYC rejected.']);
    }

    public function moveToPending(Request $request, int $id): JsonResponse
    {
        $kyc = KycVerification::with('user')->findOrFail($id);

        if (!$kyc->user) {
            return response()->json(['message' => 'The seller account linked to this KYC submission no longer exists.'], 422);
        }

        if (method_exists($kyc->user, 'trashed') && $kyc->user->trashed()) {
            return response()->json(['message' => 'This seller account has been deleted. Restore the seller account before moving KYC to pending.'], 422);
        }

        if ($kyc->status === 'approved') {
            return response()->json(['message' => 'Approved KYC records cannot be moved to pending.'], 422);
        }

        if ($kyc->status === 'pending') {
            return response()->json(['message' => 'KYC is already pending.'], 422);
        }

        $kyc->update([
            'status'           => 'pending',
            'rejection_reason' => null,
            'reviewed_by'      => null,
            'reviewed_at'      => null,
        ]);

        BroadcastNotification::create([
            'created_by' => (int) $request->user()->id,
            'title' => 'KYC Reopened',
            'message' => 'Your KYC submission has been moved back to pending review.',
            'type' => 'info',
            'audience' => 'seller',
            'target_user_id' => (int) $kyc->user_id,
        ]);

        if ($kyc->user->email) {
            try {
                Mail::raw(
                    'Your KYC status was updated to pending review by admin. Please resubmit if any document changes are requested.',
                    function ($m) use ($kyc) {
                        $m->to($kyc->user->email)->subject('KYC Resubmission Requested - DeliverLK');
                    }
                );
            } catch (\Exception $e) {
                \Log::warning('KYC pending email failed: ' . $e->getMessage());
            }
        }

        $this->sendKycStatusSms(
            $kyc->user->mobile,
            'Your KYC was moved to pending review by admin. Please check your seller dashboard and resubmit if requested.'
        );

        return response()->json(['message' => 'KYC moved back to pending review.']);
    }

    private function sendKycStatusSms(?string $mobile, string $message): void
    {
        if (!$mobile) {
            return;
        }

        try {
            $this->smsService->sendPlatform($mobile, $message);
        } catch (\Throwable $e) {
            Log::warning('KYC status SMS failed', [
                'mobile' => $mobile,
                'message' => $e->getMessage(),
            ]);
        }
    }
}
