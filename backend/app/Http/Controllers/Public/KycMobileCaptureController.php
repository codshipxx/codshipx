<?php

namespace App\Http\Controllers\Public;

use App\Http\Controllers\Controller;
use App\Models\KycVerification;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Storage;

class KycMobileCaptureController extends Controller
{
    public function session(string $token): JsonResponse
    {
        $payload = Cache::get("kyc_mobile_selfie:{$token}");

        if (!$payload) {
            return response()->json(['message' => 'Session expired or invalid'], 404);
        }

        return response()->json([
            'ok'            => true,
            'id_type'       => $payload['id_type'] ?? null,
            'id_number'     => $payload['id_number'] ?? null,
            'business_name' => $payload['business_name'] ?? null,
        ]);
    }

    public function submit(Request $request): JsonResponse
    {
        $data = $request->validate([
            'token'                   => 'required|string',
            'selfie_photo'            => 'required|file|image|max:5120',
            'selfie_latitude'         => 'required|numeric',
            'selfie_longitude'        => 'required|numeric',
            'selfie_location_address' => 'nullable|string|max:500',
        ]);

        $payload = Cache::get("kyc_mobile_selfie:{$data['token']}");
        if (!$payload) {
            return response()->json(['message' => 'Session expired or invalid'], 404);
        }

        $user = User::withTrashed()->find($payload['user_id'] ?? null);
        if (!$user) {
            return response()->json(['message' => 'User not found'], 404);
        }

        $kyc = $user->kyc;

        if ($kyc && $kyc->status === 'approved') {
            return response()->json(['message' => 'KYC is already approved.'], 422);
        }

        if ($kyc?->selfie_photo) {
            Storage::disk('private')->delete($kyc->selfie_photo);
        }

        $selfiePath = $request->file('selfie_photo')->store("kyc/{$user->id}", 'private');

        $kycData = [
            'id_type'                 => $payload['id_type'] ?? 'nic',
            'id_number'               => $payload['id_number'] ?? '',
            'business_name'           => $payload['business_name'] ?? $kyc?->business_name,
            'product_category'        => $kyc?->product_category,
            'products_selling'        => $kyc?->products_selling,
            // Mobile selfie upload alone is not a full KYC submission.
            // Keep existing status or mark as resubmit draft until seller submits full form.
            'status'                  => $kyc?->status ?? 'resubmit',
            'selfie_photo'            => $selfiePath,
            'selfie_latitude'         => $data['selfie_latitude'],
            'selfie_longitude'        => $data['selfie_longitude'],
            'selfie_location_address' => $data['selfie_location_address'] ?? null,
            'rejection_reason'        => $kyc?->rejection_reason,
            'reviewed_by'             => $kyc?->reviewed_by,
            'reviewed_at'             => $kyc?->reviewed_at,
        ];

        if ($kyc) {
            $kyc->update($kycData);
        } else {
            $kyc = KycVerification::create(array_merge(['user_id' => $user->id], $kycData));
        }

        Cache::forget("kyc_mobile_selfie:{$data['token']}");

        return response()->json([
            'message' => 'Selfie uploaded successfully with GPS location.',
            'kyc'     => $kyc->fresh(),
        ]);
    }
}
