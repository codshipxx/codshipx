<?php

namespace App\Http\Controllers\Seller;

use App\Http\Controllers\Controller;
use App\Models\KycVerification;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\Rule;

class KycController extends Controller
{
    public function show(Request $request): JsonResponse
    {
        $kyc = $request->user()->kyc;
        return response()->json($kyc);
    }

    public function submit(Request $request): JsonResponse
    {
        $user = $request->user();
        $kyc  = $user->kyc;

        // Allow approved sellers to update profile-level KYC business details
        // (for newly added fields) without forcing a full document resubmission.
        if ($kyc && $kyc->status === 'approved') {
            $approvedData = $request->validate([
                'business_name' => 'required|string|max:150',
                'product_category' => 'required|string|max:100',
                'products_selling' => 'required|string|max:1000',
            ]);

            $kyc->update([
                'business_name' => $approvedData['business_name'],
                'product_category' => $approvedData['product_category'],
                'products_selling' => $approvedData['products_selling'],
            ]);

            return response()->json([
                'message' => 'KYC business details updated successfully.',
                'kyc' => $kyc->fresh(),
            ]);
        }

        $rules = [
            'id_type'                  => 'required|in:nic,passport,license',
            'id_number'                => 'required|string|max:20',
            'id_photo_front'           => [Rule::requiredIf(!$kyc || !$kyc->id_photo_front), 'nullable', 'file', 'image', 'max:5120'],
            'id_photo_back'            => [Rule::requiredIf(!$kyc || !$kyc->id_photo_back), 'nullable', 'file', 'image', 'max:5120'],
            'selfie_photo'             => [Rule::requiredIf(!$kyc || !$kyc->selfie_photo), 'nullable', 'file', 'image', 'max:5120'],
            'business_reg_doc'         => [
                Rule::requiredIf(!$kyc || !$kyc->business_reg_doc),
                'nullable',
                'file',
                'mimetypes:application/pdf,image/jpeg,image/png,image/gif,image/webp,image/bmp,image/tiff,image/svg+xml,image/heif,image/heic',
                'max:10240',
            ],
            'business_name'            => 'required|string|max:150',
            'product_category'         => 'required|string|max:100',
            'products_selling'         => 'required|string|max:1000',
            'selfie_latitude'          => [Rule::requiredIf(!$kyc || $kyc->selfie_latitude === null), 'nullable', 'numeric'],
            'selfie_longitude'         => [Rule::requiredIf(!$kyc || $kyc->selfie_longitude === null), 'nullable', 'numeric'],
            'selfie_location_address'  => [Rule::requiredIf(!$kyc || !$kyc->selfie_location_address), 'nullable', 'string', 'max:500'],
        ];

        $validator = Validator::make($request->all(), $rules);
        if ($validator->fails()) {
            Log::warning('KYC submit validation failed', [
                'user_id' => $user->id,
                'errors' => $validator->errors()->toArray(),
            ]);

            return response()->json([
                'message' => 'Validation failed.',
                'errors' => $validator->errors(),
            ], 422);
        }

        $data = $validator->validated();

        $paths = [];

        foreach (['id_photo_front', 'id_photo_back', 'selfie_photo', 'business_reg_doc'] as $field) {
            if ($request->hasFile($field)) {
                if ($kyc?->{$field}) {
                    Storage::disk('private')->delete($kyc->{$field});
                }
                $stored = $request->file($field)->store("kyc/{$user->id}", 'private');
                if (!$stored) {
                    return response()->json(['message' => 'File upload failed. Please try again.'], 500);
                }
                $paths[$field] = $stored;
            }
        }

        $kycData = array_merge(
            ['id_type' => $data['id_type'], 'id_number' => $data['id_number'], 'status' => 'pending'],
            array_filter($paths),
            [
                'business_name'           => $data['business_name'],
                'product_category'        => $data['product_category'],
                'products_selling'        => $data['products_selling'],
                'selfie_latitude'         => array_key_exists('selfie_latitude', $data) ? $data['selfie_latitude'] : $kyc?->selfie_latitude,
                'selfie_longitude'        => array_key_exists('selfie_longitude', $data) ? $data['selfie_longitude'] : $kyc?->selfie_longitude,
                'selfie_location_address' => array_key_exists('selfie_location_address', $data) ? $data['selfie_location_address'] : $kyc?->selfie_location_address,
                'rejection_reason'        => null,
                'reviewed_by'             => null,
                'reviewed_at'             => null,
            ]
        );

        if ($kyc) {
            $kyc->update($kycData);
        } else {
            $kyc = KycVerification::create(array_merge(['user_id' => $user->id], $kycData));
        }

        return response()->json([
            'message' => 'KYC documents submitted successfully. Awaiting review.',
            'kyc'     => $kyc->fresh(),
        ]);
    }

    public function createSelfieSession(Request $request): JsonResponse
    {
        $user = $request->user();

        $data = $request->validate([
            'id_type'       => 'required|in:nic,passport,license',
            'id_number'     => 'required|string|max:20',
            'business_name' => 'nullable|string|max:150',
        ]);

        $token = Str::random(64);
        $ttlSeconds = 10 * 60;

        Cache::put("kyc_mobile_selfie:{$token}", [
            'user_id'       => $user->id,
            'id_type'       => $data['id_type'],
            'id_number'     => $data['id_number'],
            'business_name' => $data['business_name'] ?? null,
            'created_at'    => now()->toIso8601String(),
        ], now()->addSeconds($ttlSeconds));

        return response()->json([
            'token'       => $token,
            'expires_in'  => $ttlSeconds,
        ]);
    }
}
