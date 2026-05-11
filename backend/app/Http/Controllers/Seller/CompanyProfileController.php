<?php

namespace App\Http\Controllers\Seller;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\File;

class CompanyProfileController extends Controller
{
    public function show(Request $request): JsonResponse
    {
        return response()->json($request->user());
    }

    public function update(Request $request): JsonResponse
    {
        $user = $request->user();

        $data = $request->validate([
            'business_name' => 'nullable|string|max:150',
            'address' => 'nullable|string|max:255',
            'city' => 'nullable|string|max:100',
            'district' => 'nullable|string|max:100',
            'email' => 'nullable|email|max:200|unique:users,email,' . $user->id,
            'logo' => 'nullable|image|mimes:jpg,jpeg,png,webp|max:2048',
        ]);

        if ($request->hasFile('logo')) {
            $file = $request->file('logo');
            $publicDir = public_path('seller-logos');
            if (!File::exists($publicDir)) {
                File::makeDirectory($publicDir, 0755, true);
            }

            $filename = 'seller-' . $user->id . '-' . time() . '.' . $file->getClientOriginalExtension();
            $file->move($publicDir, $filename);

            // Optional cleanup for previous direct-public logo file
            if (!empty($user->profile_photo) && str_starts_with($user->profile_photo, '/seller-logos/')) {
                $oldPath = public_path(ltrim($user->profile_photo, '/'));
                if (File::exists($oldPath)) {
                    File::delete($oldPath);
                }
            }

            $data['profile_photo'] = '/seller-logos/' . $filename;
        }

        $user->update($data);

        return response()->json([
            'message' => 'Company profile updated successfully.',
            'user' => $user->fresh(),
        ]);
    }
}
