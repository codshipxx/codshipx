<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\BankTransferCreditRequest;
use App\Models\BroadcastNotification;
use App\Models\PlatformSetting;
use App\Services\CreditService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

class CreditTransferRequestController extends Controller
{
    public function __construct(private CreditService $creditService) {}

    public function slip(int $id)
    {
        $creditRequest = BankTransferCreditRequest::findOrFail($id);

        if (!$creditRequest->slip_path) {
            return response()->json(['message' => 'Slip not found.'], 404);
        }

        if (!Storage::disk('public')->exists($creditRequest->slip_path)) {
            return response()->json(['message' => 'Slip file is missing from storage.'], 404);
        }

        return response()->file(Storage::disk('public')->path($creditRequest->slip_path));
    }

    public function index(Request $request)
    {
        $status = strtolower((string) $request->query('status', 'pending'));

        return BankTransferCreditRequest::query()
            ->with([
                'seller:id,name,business_name,mobile,email',
                'package:id,name,credits,bonus_credits,price',
                'reviewer:id,name',
            ])
            ->when(in_array($status, ['pending', 'approved', 'rejected'], true), fn ($q) => $q->where('status', $status))
            ->latest('id')
            ->paginate(30)
            ->through(fn (BankTransferCreditRequest $row) => [
                'id' => $row->id,
                'seller_id' => $row->seller_id,
                'package_id' => $row->package_id,
                'status' => $row->status,
                'slip_url' => Storage::disk('public')->url($row->slip_path),
                'seller_note' => $row->seller_note,
                'admin_note' => $row->admin_note,
                'requested_price' => (float) $row->requested_price,
                'requested_package_name' => $row->requested_package_name,
                'requested_credits' => (int) $row->requested_credits,
                'requested_bonus_credits' => (int) $row->requested_bonus_credits,
                'requested_total_credits' => (int) $row->requested_total_credits,
                'approved_credits' => $row->approved_credits,
                'reviewed_at' => optional($row->reviewed_at)?->toDateTimeString(),
                'created_at' => optional($row->created_at)?->toDateTimeString(),
                'seller' => $row->seller,
                'package' => $row->package,
                'reviewer' => $row->reviewer,
            ]);
    }

    public function approve(Request $request, int $id)
    {
        $data = $request->validate([
            'admin_note' => 'nullable|string|max:1500',
        ]);

        $creditRequest = BankTransferCreditRequest::with(['seller', 'package'])->findOrFail($id);

        if ($creditRequest->status !== 'pending') {
            return response()->json(['message' => 'This request is already reviewed.'], 422);
        }

        if (!$creditRequest->seller) {
            return response()->json(['message' => 'Seller account not found for this request.'], 422);
        }

        $creditsToAssign = (int) ($creditRequest->requested_total_credits ?: 0);
        if ($creditsToAssign <= 0) {
            return response()->json(['message' => 'Invalid credit amount for this request.'], 422);
        }

        DB::transaction(function () use ($request, $data, $creditRequest, $creditsToAssign) {
            $settings = PlatformSetting::getAll([
                'purchased_credit_expiry_days' => config('cod.purchased_credit_expiry_days', 90),
            ]);
            $expiryDays = (int) ($settings['purchased_credit_expiry_days'] ?? config('cod.purchased_credit_expiry_days', 90));

            $reference = 'BANK-REQ-' . $creditRequest->id;
            $note = sprintf(
                'Bank transfer approved | %s | LKR %s',
                $creditRequest->requested_package_name ?: 'Credit package',
                number_format((float) $creditRequest->requested_price, 2, '.', '')
            );

            $this->creditService->assignPurchasedCredits(
                $creditRequest->seller,
                $creditsToAssign,
                $reference,
                $note,
                $expiryDays
            );

            $creditRequest->update([
                'status' => 'approved',
                'admin_note' => $data['admin_note'] ?? null,
                'reviewed_by' => $request->user()->id,
                'reviewed_at' => now(),
                'approved_credits' => $creditsToAssign,
            ]);

            BroadcastNotification::create([
                'created_by' => $request->user()->id,
                'title' => 'Credit Bank Transfer Approved',
                'message' => sprintf(
                    'Your bank transfer credit request for "%s" has been approved. %d credits were added to your account.',
                    $creditRequest->requested_package_name ?: 'credit package',
                    $creditsToAssign
                ),
                'type' => 'success',
                'audience' => 'seller',
                'target_user_id' => $creditRequest->seller_id,
            ]);
        });

        return response()->json(['message' => 'Request approved and credits assigned.']);
    }

    public function reject(Request $request, int $id)
    {
        $data = $request->validate([
            'admin_note' => 'required|string|max:1500',
        ]);

        $creditRequest = BankTransferCreditRequest::with('seller')->findOrFail($id);

        if ($creditRequest->status !== 'pending') {
            return response()->json(['message' => 'This request is already reviewed.'], 422);
        }

        $creditRequest->update([
            'status' => 'rejected',
            'admin_note' => $data['admin_note'],
            'reviewed_by' => $request->user()->id,
            'reviewed_at' => now(),
        ]);

        if ($creditRequest->seller_id) {
            BroadcastNotification::create([
                'created_by' => $request->user()->id,
                'title' => 'Credit Bank Transfer Rejected',
                'message' => 'Your bank transfer credit request was rejected. Please check admin note and submit a valid transfer slip again.',
                'type' => 'warning',
                'audience' => 'seller',
                'target_user_id' => $creditRequest->seller_id,
            ]);
        }

        return response()->json(['message' => 'Request rejected.']);
    }
}
