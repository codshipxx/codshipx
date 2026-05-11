<?php

namespace App\Http\Controllers\Seller;

use App\Http\Controllers\Controller;
use App\Models\BankTransferCreditRequest;
use App\Models\BroadcastNotification;
use App\Models\CreditPackage;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

class CreditTransferRequestController extends Controller
{
    public function latest(Request $request): JsonResponse
    {
        $row = BankTransferCreditRequest::with(['package:id,name,credits,bonus_credits,price'])
            ->where('seller_id', $request->user()->id)
            ->latest('id')
            ->first();

        if (!$row) {
            return response()->json(null);
        }

        return response()->json($this->formatRow($row));
    }

    public function submit(Request $request): JsonResponse
    {
        $seller = $request->user();

        $data = $request->validate([
            'package_id' => 'required|integer|exists:credit_packages,id',
            // Accept common phone/image formats for bank slips; HEIC/HEIF is common on iOS.
            'slip' => 'required|file|mimes:jpg,jpeg,png,webp,heic,heif|max:10240',
            'seller_note' => 'nullable|string|max:1500',
        ]);

        $package = CreditPackage::where('is_active', true)->find($data['package_id']);
        if (!$package) {
            return response()->json(['message' => 'Selected package is not active.'], 422);
        }

        $existingPending = BankTransferCreditRequest::where('seller_id', $seller->id)
            ->where('status', 'pending')
            ->latest('id')
            ->first();

        if ($existingPending) {
            return response()->json([
                'message' => 'You already have a pending bank transfer request. Please wait for admin review.',
                'request' => $this->formatRow($existingPending),
            ], 422);
        }

        $slipPath = $request->file('slip')->store('credit_bank_slips', 'public');

        $creditRequest = BankTransferCreditRequest::create([
            'seller_id' => $seller->id,
            'package_id' => $package->id,
            'status' => 'pending',
            'slip_path' => $slipPath,
            'seller_note' => $data['seller_note'] ?? null,
            'requested_price' => (float) $package->price,
            'requested_package_name' => (string) $package->name,
            'requested_credits' => (int) $package->credits,
            'requested_bonus_credits' => (int) $package->bonus_credits,
            'requested_total_credits' => (int) $package->total_credits,
        ]);

        BroadcastNotification::create([
            'created_by' => $seller->id,
            'title' => 'New Credit Bank Transfer Request',
            'message' => sprintf(
                'Seller %s (ID: %d) submitted a bank transfer slip for package "%s" (LKR %s). Request ID: %d. Open Admin > Credits to review.',
                $seller->business_name ?: $seller->name,
                $seller->id,
                $package->name,
                number_format((float) $package->price, 2, '.', ''),
                $creditRequest->id
            ),
            'type' => 'urgent',
            'audience' => 'admin',
        ]);

        return response()->json([
            'message' => 'Bank transfer slip submitted to admin for review.',
            'request' => $this->formatRow($creditRequest->load('package:id,name,credits,bonus_credits,price')),
        ], 201);
    }

    private function formatRow(BankTransferCreditRequest $row): array
    {
        return [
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
            'package' => $row->package ? [
                'id' => $row->package->id,
                'name' => $row->package->name,
                'credits' => (int) $row->package->credits,
                'bonus_credits' => (int) $row->package->bonus_credits,
                'price' => (float) $row->package->price,
            ] : null,
        ];
    }
}
