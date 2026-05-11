<?php
namespace App\Http\Controllers\Seller;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rule;

class StoreUserController extends Controller
{
    public function index(Request $request)
    {
        $rows = DB::table('store_users')
            ->where('seller_id', $request->user()->id)
            ->orderByDesc('id')
            ->get()
            ->map(fn ($user) => $this->sanitizeStoreUser($user));
        return response()->json($rows);
    }

    public function store(Request $request)
    {
        $sellerId = $request->user()->id;
        $data = $request->validate([
            'username'   => [
                'required',
                'string',
                'max:60',
                Rule::unique('store_users', 'username')->where(fn ($query) => $query->where('seller_id', $sellerId)),
            ],
            'first_name' => 'nullable|string|max:100',
            'last_name'  => 'nullable|string|max:100',
            'email'      => 'nullable|email|max:150',
            'password'   => 'required|string|min:6',
            'role'       => ['nullable', Rule::in($this->allowedSellerRoles())],
            'status'     => 'nullable|string|max:20',
            'store_ids'  => 'nullable|array',
        ]);
        $data['seller_id']  = $sellerId;
        $data['password']   = Hash::make($data['password']);
        $data['role']       = $this->normalizeStoreRole($data['role'] ?? 'seller_user');
        $data['status']     = $data['status'] ?? 'Active';
        $data['store_ids']  = json_encode($data['store_ids'] ?? []);
        $data['created_at'] = $data['updated_at'] = now();

        $id = DB::table('store_users')->insertGetId($data);
        $user = DB::table('store_users')->find($id);
        return response()->json($this->sanitizeStoreUser($user), 201);
    }

    public function update(Request $request, $id)
    {
        $sellerId = $request->user()->id;
        $user = DB::table('store_users')->where('id', $id)->where('seller_id', $sellerId)->first();
        if (!$user) return response()->json(['message' => 'Not found'], 404);

        $data = $request->validate([
            'username'   => [
                'required',
                'string',
                'max:60',
                Rule::unique('store_users', 'username')
                    ->where(fn ($query) => $query->where('seller_id', $sellerId))
                    ->ignore($id),
            ],
            'first_name' => 'nullable|string|max:100',
            'last_name'  => 'nullable|string|max:100',
            'email'      => 'nullable|email|max:150',
            'password'   => 'nullable|string|min:6',
            'role'       => ['nullable', Rule::in($this->allowedSellerRoles())],
            'status'     => 'nullable|string|max:20',
            'store_ids'  => 'nullable|array',
        ]);

        if (isset($data['password']) && $data['password']) {
            $data['password'] = Hash::make($data['password']);
        } else {
            unset($data['password']);
        }
        if (isset($data['store_ids'])) {
            $data['store_ids'] = json_encode($data['store_ids']);
        }
        if (isset($data['role'])) {
            $data['role'] = $this->normalizeStoreRole($data['role']);
        }
        $data['updated_at'] = now();

        DB::table('store_users')->where('id', $id)->update($data);
        $updated = DB::table('store_users')->find($id);
        return response()->json($this->sanitizeStoreUser($updated));
    }

    public function destroy(Request $request, $id)
    {
        DB::table('store_users')->where('id', $id)->where('seller_id', $request->user()->id)->delete();
        return response()->json(['message' => 'Deleted']);
    }

    private function allowedSellerRoles(): array
    {
        return [
            'seller_admin',
            'seller_user',
            'seller_viewer',
            'ADMIN',
            'USER',
        ];
    }

    private function normalizeStoreRole(?string $role): string
    {
        return match (strtoupper((string) $role)) {
            'ADMIN', 'SELLER_ADMIN' => 'seller_admin',
            'SELLER_VIEWER' => 'seller_viewer',
            default => 'seller_user',
        };
    }

    private function sanitizeStoreUser(object $user): object
    {
        unset($user->password);
        $user->role = $this->normalizeStoreRole($user->role ?? null);

        return $user;
    }
}
