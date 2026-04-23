<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Models\VerifiedDirectory;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class DirectoryController extends Controller
{
    /**
     * List all sellers with their directory status.
     */
    public function index(Request $request): JsonResponse
    {
        $query = User::where('role', 'seller')
            ->with(['badge:id,user_id,level', 'score:id,user_id,delivery_rate,score', 'directoryListing'])
            ->when($request->search, fn ($q) => $q
                ->where('name', 'like', "%{$request->search}%")
                ->orWhere('business_name', 'like', "%{$request->search}%"))
            ->when($request->listed === 'true', fn ($q) => $q->whereHas('directoryListing'))
            ->when($request->listed === 'false', fn ($q) => $q->whereDoesntHave('directoryListing'));

        return response()->json($query->orderBy('created_at', 'desc')->paginate(25));
    }

    /**
     * Add a seller to the public directory.
     */
    public function add(Request $request, int $userId): JsonResponse
    {
        $user = User::where('role', 'seller')->findOrFail($userId);

        $data = $request->validate([
            'display_name'   => 'nullable|string|max:100',
            'category'       => 'nullable|string|max:100',
            'contact_number' => 'nullable|string|max:20',
            'website_url'    => 'nullable|url|max:255',
            'description'    => 'nullable|string|max:500',
            'is_visible'     => 'boolean',
            'sort_order'     => 'nullable|integer|min:0',
        ]);

        $directory = VerifiedDirectory::updateOrCreate(
            ['user_id' => $user->id],
            array_merge([
                'display_name'   => $user->business_name ?? $user->name,
                'contact_number' => $user->mobile,
                'is_visible'     => true,
                'sort_order'     => 0,
            ], $data)
        );

        return response()->json(['message' => 'Seller added to directory.', 'directory' => $directory]);
    }

    /**
     * Toggle visibility of a directory listing.
     */
    public function toggle(Request $request, int $userId): JsonResponse
    {
        $directory = VerifiedDirectory::where('user_id', $userId)->firstOrFail();
        $directory->update(['is_visible' => !$directory->is_visible]);

        return response()->json([
            'message'    => $directory->is_visible ? 'Listing made visible.' : 'Listing hidden.',
            'is_visible' => $directory->is_visible,
        ]);
    }

    /**
     * Update directory listing details.
     */
    public function update(Request $request, int $userId): JsonResponse
    {
        $data = $request->validate([
            'display_name'   => 'nullable|string|max:100',
            'category'       => 'nullable|string|max:100',
            'contact_number' => 'nullable|string|max:20',
            'website_url'    => 'nullable|url|max:255',
            'description'    => 'nullable|string|max:500',
            'is_visible'     => 'boolean',
            'sort_order'     => 'nullable|integer|min:0',
        ]);

        $directory = VerifiedDirectory::where('user_id', $userId)->firstOrFail();
        $directory->update($data);

        return response()->json(['message' => 'Directory listing updated.', 'directory' => $directory]);
    }

    /**
     * Remove a seller from the public directory.
     */
    public function remove(int $userId): JsonResponse
    {
        VerifiedDirectory::where('user_id', $userId)->delete();
        return response()->json(['message' => 'Seller removed from directory.']);
    }
}
