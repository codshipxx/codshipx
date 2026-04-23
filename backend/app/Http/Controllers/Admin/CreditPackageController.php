<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\CreditPackage;
use App\Models\PlatformSetting;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class CreditPackageController extends Controller
{
    public function index(): JsonResponse
    {
        $packages = CreditPackage::orderBy('sort_order')->orderBy('credits')->get();

        $settings = PlatformSetting::getAll([
            'free_credit_expiry_days'      => config('cod.free_credit_expiry_days', 7),
            'purchased_credit_expiry_days' => config('cod.purchased_credit_expiry_days', 90),
            'approval_bonus_credits'       => config('cod.seller_approval_free_credits', 20),
            'low_credit_threshold'         => config('cod.low_credit_threshold', 10),
        ]);

        return response()->json([
            'packages' => $packages,
            'settings' => $settings,
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name'          => 'required|string|max:100',
            'credits'       => 'required|integer|min:1',
            'price'         => 'required|numeric|min:1',
            'bonus_credits' => 'nullable|integer|min:0',
            'description'   => 'nullable|string|max:255',
            'is_active'     => 'nullable|boolean',
            'is_popular'    => 'nullable|boolean',
            'expiry_days'   => 'nullable|integer|min:0',
            'sort_order'    => 'nullable|integer|min:0',
        ]);

        $package = CreditPackage::create([
            'name'          => $data['name'],
            'credits'       => $data['credits'],
            'price'         => $data['price'],
            'bonus_credits' => $data['bonus_credits'] ?? 0,
            'description'   => $data['description'] ?? null,
            'is_active'     => $data['is_active'] ?? true,
            'is_popular'    => $data['is_popular'] ?? false,
            'expiry_days'   => $data['expiry_days'] ?? config('cod.purchased_credit_expiry_days', 90),
            'sort_order'    => $data['sort_order'] ?? 0,
        ]);

        return response()->json(['message' => 'Package created.', 'package' => $package], 201);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $package = CreditPackage::findOrFail($id);

        $data = $request->validate([
            'name'          => 'sometimes|string|max:100',
            'credits'       => 'sometimes|integer|min:1',
            'price'         => 'sometimes|numeric|min:1',
            'bonus_credits' => 'nullable|integer|min:0',
            'description'   => 'nullable|string|max:255',
            'is_active'     => 'nullable|boolean',
            'is_popular'    => 'nullable|boolean',
            'expiry_days'   => 'nullable|integer|min:0',
            'sort_order'    => 'nullable|integer|min:0',
        ]);

        $package->update($data);

        return response()->json(['message' => 'Package updated.', 'package' => $package->fresh()]);
    }

    public function destroy(int $id): JsonResponse
    {
        CreditPackage::findOrFail($id)->delete();
        return response()->json(['message' => 'Package deleted.']);
    }

    public function updateSettings(Request $request): JsonResponse
    {
        $data = $request->validate([
            'free_credit_expiry_days'      => 'required|integer|min:0',
            'purchased_credit_expiry_days' => 'required|integer|min:0',
            'approval_bonus_credits'       => 'required|integer|min:0',
            'low_credit_threshold'         => 'required|integer|min:0',
        ]);

        PlatformSetting::setMany($data);

        return response()->json(['message' => 'Credit settings saved.', 'settings' => $data]);
    }
}
