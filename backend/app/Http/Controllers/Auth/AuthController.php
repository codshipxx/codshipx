<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Mail\WelcomeMail;
use App\Models\User;
use App\Services\CreditService;
use App\Services\OtpService;
use Illuminate\Database\QueryException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Schema;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class AuthController extends Controller
{
    public function __construct(
        private OtpService $otpService,
        private CreditService $creditService
    ) {}

    /**
     * Step 1: Register — send OTP
     */
    public function register(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name'           => 'required|string|max:100',
            'mobile'         => [
                'required',
                'string',
                'regex:/^(\+94|0)[0-9]{9}$/',
                Rule::unique('users', 'mobile')->where(fn ($query) => $query->whereNull('deleted_at')),
            ],
            'password'       => 'required|string|min:8|confirmed',
            'terms_accepted' => 'required|accepted',
            'business_name'  => 'nullable|string|max:150',
            'email'          => 'nullable|email|max:200',
        ]);

        $data['mobile'] = $this->normalizeMobile($data['mobile']);

        // Store registration data in cache temporarily
        cache()->put("register:{$data['mobile']}", $data, now()->addMinutes(30));

        $this->otpService->sendOtp($data['mobile'], 'registration');

        return response()->json([
            'message'        => 'OTP sent to your mobile number.',
            'mobile'         => $data['mobile'],
            'sms_driver_mode' => config('cod.sms_driver'),
        ]);
    }

    /**
     * Step 2: Verify mobile OTP — create account, then send email OTP if email provided
     */
    public function verifyRegistration(Request $request): JsonResponse
    {
        $data = $request->validate([
            'login'    => 'nullable|string',
            'mobile'   => 'nullable|string',
            'username' => 'nullable|string',
            'otp'    => 'required|string|size:6',
        ]);

        $identifier = trim((string) ($data['login'] ?? $data['mobile'] ?? $data['username'] ?? ''));

        if ($identifier === '') {
            throw ValidationException::withMessages([
                'login' => 'Mobile number or username is required.',
            ]);
        }

        if ($this->looksLikePhone($identifier)) {
            $user = User::where('mobile', $this->normalizeMobile($identifier))->first();
        } elseif (Schema::hasColumn('users', 'username')) {
            $user = User::whereRaw('LOWER(username) = ?', [mb_strtolower($identifier)])->first();
        } else {
            $user = User::where('mobile', $this->normalizeMobile($identifier))->first();
        }

        if (!$this->otpService->verifyOtp($data['mobile'], $data['otp'], 'registration')) {
            return response()->json(['message' => 'Invalid or expired OTP.'], 422);
        }

        $regData = cache()->pull("register:{$data['mobile']}");
        if (!$regData) {
            return response()->json(['message' => 'Registration session expired. Please start again.'], 422);
        }

        $existingUser = User::withTrashed()->where('mobile', $regData['mobile'])->first();

        if ($existingUser && !$existingUser->trashed()) {
            return response()->json(['message' => 'An account with this mobile number already exists.'], 422);
        }

        if ($existingUser && $existingUser->trashed()) {
            $existingUser->restore();
            $existingUser->update([
                'name'               => $regData['name'],
                'password'           => Hash::make($regData['password']),
                'business_name'      => $regData['business_name'] ?? null,
                'role'               => 'seller',
                'status'             => 'active',
                'mobile_verified'    => true,
                'mobile_verified_at' => now(),
                'terms_accepted'     => true,
                'terms_accepted_at'  => now(),
            ]);
            $user = $existingUser->fresh();
        } else {
            // Email is optional in this flow; if it already belongs to another account, continue without email.
            $resolvedEmail = $this->resolveEmail($regData['email'] ?? null);

            try {
                $user = User::create([
                    'name'               => $regData['name'],
                    'mobile'             => $regData['mobile'],
                    'email'              => $resolvedEmail,
                    'password'           => Hash::make($regData['password']),
                    'business_name'      => $regData['business_name'] ?? null,
                    'role'               => 'seller',
                    'mobile_verified'    => true,
                    'mobile_verified_at' => now(),
                    'terms_accepted'     => true,
                    'terms_accepted_at'  => now(),
                ]);
            } catch (QueryException $e) {
                if ($this->isDuplicateKeyException($e, ['users_email_unique', 'email'])) {
                    return response()->json(['message' => 'This email address is already registered.'], 422);
                }
                if ($this->isDuplicateKeyException($e, ['users_mobile_unique', 'mobile'])) {
                    return response()->json(['message' => 'This mobile number is already registered.'], 422);
                }
                throw $e;
            }
        }

        try {
            $this->creditService->initializeWallet($user);
        } catch (\Throwable $e) {
            Log::error('Wallet initialization failed during registration verify', [
                'user_id' => $user->id,
                'mobile' => $user->mobile,
                'error' => $e->getMessage(),
            ]);
        }

        // If email provided — send email OTP and ask frontend to verify it
        if (!empty($regData['email'])) {
            try {
                $this->otpService->sendOtp($regData['email'], 'email_verification');
            } catch (\Throwable $e) {
                \Log::warning('Email OTP send failed: ' . $e->getMessage());
            }
            $token = $user->createToken('auth_token')->plainTextToken;
            return response()->json([
                'message'         => 'Mobile verified! Please verify your email.',
                'next_step'       => 'email_verification',
                'email'           => $regData['email'],
                'mobile'          => $regData['mobile'],
                'user'            => $this->safeUserPayload($user),
                'token'           => $token,
                'sms_driver_mode' => config('cod.sms_driver'),
            ], 201);
        }

        // No email — registration complete
        if ($user->email) {
            try { Mail::to($user->email)->send(new WelcomeMail($user)); } catch (\Exception $e) {
                \Log::warning('Welcome email failed: ' . $e->getMessage());
            }
        }

        $token = $user->createToken('auth_token')->plainTextToken;
        return response()->json([
            'message' => 'Registration successful! Welcome to COD Platform.',
            'user'    => $this->safeUserPayload($user),
            'token'   => $token,
        ], 201);
    }

    /**
     * Step 3: Verify email OTP (after mobile verified)
     */
    public function verifyEmail(Request $request): JsonResponse
    {
        $data = $request->validate([
            'email' => 'required|email',
            'otp'   => 'required|string|size:6',
        ]);

        if (!$this->otpService->verifyOtp($data['email'], $data['otp'], 'email_verification')) {
            return response()->json(['message' => 'Invalid or expired email OTP.'], 422);
        }

        $user = $request->user();
        $user->update([
            'email_verified'    => true,
            'email_verified_at' => now(),
        ]);

        try { Mail::to($user->email)->send(new WelcomeMail($user)); } catch (\Exception $e) {
            \Log::warning('Welcome email failed: ' . $e->getMessage());
        }

        return response()->json([
            'message' => 'Email verified! Registration complete. Welcome to COD Platform.',
            'user'    => $this->safeUserPayload($user->fresh()),
        ]);
    }

    /**
     * Resend email OTP
     */
    public function resendEmailOtp(Request $request): JsonResponse
    {
        $user = $request->user();
        if (!$user->email) {
            return response()->json(['message' => 'No email address on file.'], 422);
        }
        try {
            $this->otpService->sendOtp($user->email, 'email_verification');
        } catch (\Throwable $e) {
            \Log::error('Resend email OTP failed: ' . $e->getMessage());
            return response()->json(['message' => 'Failed to send email OTP. Please try again.'], 500);
        }
        return response()->json(['message' => 'Email OTP resent.']);
    }

    /**
     * Login — send OTP or password
     */
    public function login(Request $request): JsonResponse
    {
        $data = $request->validate([
            'login'    => 'nullable|string',
            'mobile'   => 'nullable|string',
            'username' => 'nullable|string',
            'password' => 'required|string',
        ]);

        $identifier = trim((string) ($data['login'] ?? $data['mobile'] ?? $data['username'] ?? ''));

        if ($identifier === '') {
            throw ValidationException::withMessages([
                'login' => 'Mobile number or username is required.',
            ]);
        }

        $storeUser = null;
        $tokenName = 'auth_token';
        $tokenAbilities = ['*'];

        if ($this->looksLikePhone($identifier)) {
            $user = User::where('mobile', $this->normalizeMobile($identifier))->first();
        } elseif (Schema::hasColumn('users', 'username')) {
            $user = User::whereRaw('LOWER(username) = ?', [mb_strtolower($identifier)])->first();
        } else {
            $user = User::where('mobile', $this->normalizeMobile($identifier))->first();
        }

        if ($user) {
            if (!Hash::check($data['password'], (string) $user->password)) {
                throw ValidationException::withMessages([
                    'login' => 'Invalid mobile number, username, or password.',
                ]);
            }
        } else {
            $storeUser = $this->findStoreUserByIdentifier($identifier);

            if (!$storeUser || !Hash::check($data['password'], (string) ($storeUser->password ?? ''))) {
                throw ValidationException::withMessages([
                    'login' => 'Invalid mobile number, username, or password.',
                ]);
            }

            if (($storeUser->status ?? 'Active') !== 'Active') {
                return response()->json(['message' => 'Your sub-user account is inactive.'], 403);
            }

            $parentSeller = User::find($storeUser->seller_id ?? 0);

            if (!$parentSeller || !$parentSeller->isSeller()) {
                throw ValidationException::withMessages([
                    'login' => 'Seller account for this user could not be found.',
                ]);
            }

            $user = $parentSeller;
            $tokenName = 'store_user_' . (string) $storeUser->id;
            $tokenAbilities = $this->resolveStoreUserTokenAbilities((string) ($storeUser->role ?? 'seller_user'));
        }

        if (!$user) {
            throw ValidationException::withMessages([
                'login' => 'Invalid mobile number, username, or password.',
            ]);
        }

        if ($user->status === 'banned') {
            return response()->json(['message' => 'Your account has been permanently banned.'], 403);
        }

        if ($user->status === 'suspended') {
            return response()->json(['message' => 'Your account has been suspended. Please contact support.'], 403);
        }

        $token = $user->createToken($tokenName, $tokenAbilities)->plainTextToken;

        $storeUserPayload = null;
        if ($storeUser) {
            $storeIds = [];
            if (!empty($storeUser->store_ids)) {
                $decoded = json_decode((string) $storeUser->store_ids, true);
                if (is_array($decoded)) {
                    $storeIds = $decoded;
                }
            }

            $storeUserPayload = [
                'id' => $storeUser->id,
                'username' => $storeUser->username,
                'role' => $this->normalizeStoreRole((string) ($storeUser->role ?? 'seller_user')),
                'status' => $storeUser->status,
                'store_ids' => $storeIds,
            ];
        }

        return response()->json([
            'message' => 'Login successful.',
            'user'    => $this->safeUserPayload($user),
            'token'   => $token,
            'store_user' => $storeUserPayload,
        ]);
    }

    public function sendPasswordResetOtp(Request $request): JsonResponse
    {
        $data = $request->validate([
            'mobile' => ['required', 'string', 'regex:/^(\+94|0)[0-9]{9}$/'],
        ]);

        $data['mobile'] = $this->normalizeMobile($data['mobile']);

        $user = User::where('mobile', $data['mobile'])->first();

        if (!$user) {
            return response()->json(['message' => 'No account was found for that mobile number.'], 404);
        }

        $this->otpService->sendOtp($data['mobile'], 'password_reset');

        return response()->json([
            'message' => 'Password reset OTP sent to your mobile number.',
            'mobile' => $data['mobile'],
            'sms_driver_mode' => config('cod.sms_driver'),
        ]);
    }

    public function resetPassword(Request $request): JsonResponse
    {
        $data = $request->validate([
            'mobile' => ['required', 'string', 'regex:/^(\+94|0)[0-9]{9}$/'],
            'otp' => 'required|string|size:6',
            'password' => 'required|string|min:8|confirmed',
        ]);

        $data['mobile'] = $this->normalizeMobile($data['mobile']);

        if (!$this->otpService->verifyOtp($data['mobile'], $data['otp'], 'password_reset')) {
            return response()->json(['message' => 'Invalid or expired OTP.'], 422);
        }

        $user = User::where('mobile', $data['mobile'])->first();

        if (!$user) {
            return response()->json(['message' => 'No account was found for that mobile number.'], 404);
        }

        $user->update([
            'password' => Hash::make($data['password']),
            'mobile_verified' => true,
            'mobile_verified_at' => $user->mobile_verified_at ?? now(),
        ]);

        $token = $user->createToken('auth_token')->plainTextToken;

        return response()->json([
            'message' => 'Password reset successful.',
            'user' => $this->safeUserPayload($user),
            'token' => $token,
        ]);
    }

    public function setPassword(Request $request): JsonResponse
    {
        $data = $request->validate([
            'password' => 'required|string|min:8|confirmed',
        ]);

        $user = $request->user();

        $user->update([
            'password' => Hash::make($data['password']),
            'mobile_verified' => true,
            'mobile_verified_at' => $user->mobile_verified_at ?? now(),
        ]);

        return response()->json([
            'message' => 'Password created successfully.',
            'user' => $this->safeUserPayload($user->fresh()),
        ]);
    }

    public function changePassword(Request $request): JsonResponse
    {
        $data = $request->validate([
            'old_password' => 'required|string',
            'new_password' => 'required|string|min:8|confirmed',
        ]);

        $user = $request->user();

        if (!Hash::check($data['old_password'], (string) $user->password)) {
            return response()->json(['message' => 'Current password is incorrect.'], 422);
        }

        $user->update([
            'password' => Hash::make($data['new_password']),
            'mobile_verified' => true,
            'mobile_verified_at' => $user->mobile_verified_at ?? now(),
        ]);

        return response()->json([
            'message' => 'Password changed successfully.',
            'user' => $this->safeUserPayload($user->fresh()),
        ]);
    }

    /**
     * Logout
     */
    public function logout(Request $request): JsonResponse
    {
        $request->user()->currentAccessToken()->delete();

        return response()->json(['message' => 'Logged out successfully.']);
    }

    /**
     * Get authenticated user
     */
    public function me(Request $request): JsonResponse
    {
        return response()->json($this->safeUserPayload($request->user()));
    }

    public function updateTheme(Request $request): JsonResponse
    {
        $data = $request->validate([
            'theme' => 'required|in:dark,light',
        ]);

        $user = $request->user();
        $user->update(['preferred_theme' => $data['theme']]);

        return response()->json([
            'message' => 'Theme updated.',
            'user' => $this->safeUserPayload($user->fresh()),
        ]);
    }

    private function safeUserPayload(User $user): User
    {
        try {
            return $user->load(['credit', 'kyc', 'badge', 'score', 'courierAccount']);
        } catch (\Throwable $e) {
            Log::warning('User relation load failed in AuthController', [
                'user_id' => $user->id,
                'error' => $e->getMessage(),
            ]);
            return $user;
        }
    }

    private function findStoreUserByIdentifier(string $identifier): ?object
    {
        return DB::table('store_users')
            ->whereRaw('LOWER(username) = ?', [mb_strtolower($identifier)])
            ->first();
    }

    private function resolveStoreUserTokenAbilities(string $role): array
    {
        $normalized = $this->normalizeStoreRole($role);
        $abilities = (array) config("seller_roles.permissions.{$normalized}", []);

        if (empty($abilities)) {
            return ['orders.view'];
        }

        return $abilities;
    }

    private function normalizeStoreRole(string $role): string
    {
        return match (strtoupper($role)) {
            'ADMIN', 'SELLER_ADMIN' => 'seller_admin',
            'SELLER_VIEWER' => 'seller_viewer',
            default => 'seller_user',
        };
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

    private function looksLikePhone(string $value): bool
    {
        $digits = preg_replace('/\D+/', '', trim($value));

        if (!$digits) {
            return false;
        }

        return strlen($digits) >= 9 && strlen($digits) <= 12;
    }

    private function resolveEmail(?string $email): ?string
    {
        if (!$email) return null;

        $normalizedEmail = mb_strtolower(trim($email));
        if ($normalizedEmail === '') return null;

        if (User::withTrashed()->whereRaw('LOWER(TRIM(email)) = ?', [$normalizedEmail])->exists()) return null;
        return $normalizedEmail;
    }

    private function isDuplicateKeyException(QueryException $e, array $hints = []): bool
    {
        $message = mb_strtolower($e->getMessage());
        $errorCode = (int) ($e->errorInfo[1] ?? 0);

        if ($errorCode === 1062 || str_contains($message, 'duplicate entry')) {
            if (empty($hints)) {
                return true;
            }

            foreach ($hints as $hint) {
                if (str_contains($message, mb_strtolower($hint))) {
                    return true;
                }
            }

            // Unknown duplicate key target, still treat as duplicate.
            return true;
        }

        return false;
    }
}
