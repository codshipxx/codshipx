<?php

namespace App\Http\Controllers\Seller;

use App\Http\Controllers\Controller;
use App\Models\KycVerification;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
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

        // Only allow submission if not already approved
        if ($kyc && $kyc->status === 'approved') {
            return response()->json(['message' => 'KYC is already approved.'], 422);
        }

        $data = $request->validate([
            'id_type'                  => 'required|in:nic,passport,license',
            'id_number'                => 'required|string|max:20',
            'id_photo_front'           => [Rule::requiredIf(!$kyc || !$kyc->id_photo_front), 'nullable', 'file', 'image', 'max:5120'],
            'id_photo_back'            => 'nullable|file|image|max:5120',
            'selfie_photo'             => [Rule::requiredIf(!$kyc || !$kyc->selfie_photo), 'nullable', 'file', 'image', 'max:5120'],
            'business_reg_doc'         => 'nullable|file|mimes:pdf,jpg,jpeg,png|max:10240',
            'business_name'            => 'nullable|string|max:150',
            'selfie_latitude'          => 'nullable|numeric',
            'selfie_longitude'         => 'nullable|numeric',
            'selfie_location_address'  => 'nullable|string|max:500',
        ]);

        $paths = [];

        foreach (['id_photo_front', 'id_photo_back', 'selfie_photo', 'business_reg_doc'] as $field) {
            if ($request->hasFile($field)) {
                if ($kyc?->{$field}) {
                    Storage::disk('private')->delete($kyc->{$field});
                }
                $paths[$field] = $request->file($field)->store("kyc/{$user->id}", 'private');
            }
        }

        $kycData = array_merge(
            ['id_type' => $data['id_type'], 'id_number' => $data['id_number'], 'status' => 'pending'],
            array_filter($paths),
            [
                'business_name'           => $data['business_name'] ?? null,
                'selfie_latitude'         => $data['selfie_latitude'] ?? null,
                'selfie_longitude'        => $data['selfie_longitude'] ?? null,
                'selfie_location_address' => $data['selfie_location_address'] ?? null,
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
}
