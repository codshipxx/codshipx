<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rule;

class AdminUserController extends Controller
{
    public function roles(): JsonResponse
    {
        $roles = config('admin_roles.roles', []);
        $permissions = config('admin_roles.permissions', []);
        $profiles = config('admin_roles.profiles', []);

        return response()->json([
            'roles' => collect($roles)
                ->reject(fn ($label, $code) => $code === 'super_admin')
                ->map(fn ($label, $code) => [
                    'code' => $code,
                    'label' => $label,
                    'permissions' => (array) ($profiles[$code]['permissions'] ?? $permissions[$code] ?? []),
                    'limitations' => (array) ($profiles[$code]['limitations'] ?? []),
                ])
                ->values(),
        ]);
    }

    public function sellerRoles(): JsonResponse
    {
        $roles = config('seller_roles.roles', []);
        $permissions = config('seller_roles.permissions', []);
        $profiles = config('seller_roles.profiles', []);

        return response()->json([
            'roles' => collect($roles)
                ->map(fn ($label, $code) => [
                    'code' => $code,
                    'label' => $label,
                    'permissions' => (array) ($profiles[$code]['permissions'] ?? $permissions[$code] ?? []),
                    'limitations' => (array) ($profiles[$code]['limitations'] ?? []),
                ])
                ->values(),
        ]);
    }

    public function index(Request $request): JsonResponse
    {
        $q = trim((string) $request->query('q', ''));

        $admins = User::query()
            ->where('role', 'admin')
            ->when($q !== '', function ($query) use ($q) {
                $query->where(function ($w) use ($q) {
                    $w->where('name', 'like', "%{$q}%")
                      ->orWhere('mobile', 'like', "%{$q}%")
                      ->orWhere('email', 'like', "%{$q}%")
                      ->orWhere('username', 'like', "%{$q}%");
                });
            })
            ->orderByDesc('id')
            ->paginate(20, [
                'id',
                'name',
                'username',
                'mobile',
                'email',
                'role',
                'admin_role',
                'status',
                'created_at',
                'created_by_user_id',
            ]);

        return response()->json($admins);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => 'required|string|max:120',
            'username' => 'required|string|min:4|max:60|alpha_dash|unique:users,username',
            'mobile' => ['required', 'string', 'regex:/^(\+94|0)[0-9]{9}$/', 'unique:users,mobile'],
            'email' => 'nullable|email|unique:users,email',
            'password' => 'required|string|min:8|confirmed',
            'admin_role' => ['required', Rule::in($this->availableAdminRoles())],
            'status' => 'nullable|in:active,suspended,banned',
        ]);

        $admin = User::create([
            'name' => $data['name'],
            'username' => strtolower(trim($data['username'])),
            'mobile' => $this->normalizeMobile($data['mobile']),
            'email' => isset($data['email']) ? strtolower(trim((string) $data['email'])) : null,
            'password' => Hash::make($data['password']),
            'role' => 'admin',
            'admin_role' => $data['admin_role'],
            'status' => $data['status'] ?? 'active',
            'mobile_verified' => true,
            'mobile_verified_at' => now(),
            'created_by_user_id' => $request->user()->id,
        ]);

        return response()->json([
            'message' => 'Admin user created successfully.',
            'admin' => $admin->only([
                'id', 'name', 'username', 'mobile', 'email', 'role', 'admin_role', 'status', 'created_at',
            ]),
        ], 201);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $admin = User::query()->where('role', 'admin')->findOrFail($id);

        $data = $request->validate([
            'name' => 'sometimes|required|string|max:120',
            'username' => 'sometimes|required|string|min:4|max:60|alpha_dash|unique:users,username,' . $admin->id,
            'mobile' => ['sometimes', 'required', 'string', 'regex:/^(\+94|0)[0-9]{9}$/', 'unique:users,mobile,' . $admin->id],
            'email' => 'sometimes|nullable|email|unique:users,email,' . $admin->id,
            'admin_role' => ['sometimes', 'required', Rule::in($this->availableAdminRoles())],
            'status' => 'sometimes|required|in:active,suspended,banned',
        ]);

        if (array_key_exists('admin_role', $data) && $admin->id === $request->user()->id) {
            return response()->json(['message' => 'You cannot change your own role.'], 422);
        }

        if (array_key_exists('name', $data)) {
            $admin->name = $data['name'];
        }

        if (array_key_exists('username', $data)) {
            $admin->username = strtolower(trim($data['username']));
        }

        if (array_key_exists('mobile', $data)) {
            $admin->mobile = $this->normalizeMobile($data['mobile']);
        }

        if (array_key_exists('email', $data)) {
            $admin->email = $data['email'] ? strtolower(trim((string) $data['email'])) : null;
        }

        if (array_key_exists('admin_role', $data)) {
            $admin->admin_role = $data['admin_role'];
        }

        if (array_key_exists('status', $data)) {
            $admin->status = $data['status'];
        }

        $admin->save();

        return response()->json([
            'message' => 'Admin user updated successfully.',
            'admin' => $admin->only([
                'id', 'name', 'username', 'mobile', 'email', 'role', 'admin_role', 'status', 'created_at',
            ]),
        ]);
    }

    public function resetPassword(Request $request, int $id): JsonResponse
    {
        $admin = User::query()->where('role', 'admin')->findOrFail($id);

        $data = $request->validate([
            'new_password' => 'required|string|min:8|confirmed',
        ]);

        $admin->password = Hash::make($data['new_password']);
        $admin->save();

        return response()->json([
            'message' => 'Password has been reset successfully.',
        ]);
    }

    private function normalizeMobile(string $mobile): string
    {
        $digits = preg_replace('/\D+/', '', trim($mobile));

        if (!$digits) {
            return trim($mobile);
        }

        if (str_starts_with($digits, '94')) {
            $digits = substr($digits, 2);
        }

        if (str_starts_with($digits, '0')) {
            $digits = substr($digits, 1);
        }

        $digits = substr($digits, 0, 9);

        if (strlen($digits) !== 9) {
            return trim($mobile);
        }

        return '0' . $digits;
    }

    private function availableAdminRoles(): array
    {
        return array_values(array_filter(
            array_keys(config('admin_roles.roles', [])),
            fn (string $role): bool => $role !== 'super_admin'
        ));
    }
}
