<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Services\CreditService;
use App\Services\OtpService;
use Illuminate\Database\QueryException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class GoogleAuthController extends Controller
{
    public function __construct(
        private CreditService $creditService,
        private OtpService $otpService
    ) {}

    /**
     * Verify Google ID token and sign in or begin registration.
     * POST /api/auth/google
     */
    public function handleGoogle(Request $request): JsonResponse
    {
        try {
            $data = $request->validate([
                'id_token' => 'required|string',
            ]);

            // Verify token with Google
            $googleUser = $this->verifyGoogleToken($data['id_token']);
            if (!$googleUser) {
                return response()->json(['message' => 'Invalid Google token.'], 422);
            }

            $googleId = $googleUser['sub'];
            $email    = isset($googleUser['email']) ? mb_strtolower(trim($googleUser['email'])) : null;
            $name     = $googleUser['name'] ?? 'Google User';

            // Check if user exists by google_id or email
            $user = null;
            $user = User::where('google_id', $googleId)->first();
            if (!$user && $email) {
                $user = User::withTrashed()->whereRaw('LOWER(TRIM(email)) = ?', [$email])->first();
            }

            if ($user) {
                // Existing user — update google_id if needed and log in
                if (!$user->google_id) {
                    $patch = ['google_id' => $googleId];
                    $patch['email_verified'] = true;
                    $patch['email_verified_at'] = now();
                    $user->update($patch);
                }

                if ($user->status === 'banned') {
                    return response()->json(['message' => 'Your account has been permanently banned.'], 403);
                }

                $token = $user->createToken('auth_token')->plainTextToken;

                return response()->json([
                    'action' => 'login',
                    'message' => 'Login successful.',
                    'user'  => $this->safeUserPayload($user),
                    'token' => $token,
                ]);
            }

            // New user — need mobile verification before creating account
            // Return google profile so frontend can collect mobile number
            return response()->json([
                'action'     => 'register',
                'message'    => 'Mobile verification required.',
                'google_id'  => $googleId,
                'email'      => $email,
                'name'       => $name,
                'avatar'     => $googleUser['picture'] ?? null,
            ]);
        } catch (ValidationException $e) {
            throw $e;
        } catch (\Throwable $e) {
            $ref = (string) \Illuminate\Support\Str::uuid();
            Log::error('Unhandled error in handleGoogle', [
                'ref' => $ref,
                'error' => $e->getMessage(),
                'trace' => $e->getTraceAsString(),
            ]);
            return response()->json(['message' => 'Google login failed. Ref: ' . $ref], 500);
        }
    }

    /**
     * Complete Google registration after mobile OTP verified.
     * POST /api/auth/google/complete
     */
    public function completeRegistration(Request $request): JsonResponse
    {
        try {
            $data = $request->validate([
                'google_id'     => 'required|string',
                'email'         => 'nullable|email',
                'name'          => 'required|string|max:100',
                'mobile'        => 'required|string',
                'business_name' => 'nullable|string|max:150',
                'otp'           => 'required|string|size:6',
            ]);

            $mobile = $this->normalizeLkMobile($data['mobile']);
            if (!$mobile) {
                return response()->json(['message' => 'Invalid mobile number format.'], 422);
            }

            // Verify OTP
            try {
                if (!$this->otpService->verifyOtp($mobile, $data['otp'], 'registration')) {
                    return response()->json(['message' => 'Invalid or expired OTP.'], 422);
                }
            } catch (\Throwable $e) {
                Log::error('Google OTP verification failed unexpectedly', [
                    'mobile' => $mobile,
                    'error' => $e->getMessage(),
                ]);
                return response()->json(['message' => 'OTP verification failed. Please request a new OTP and try again.'], 500);
            }

            // Check mobile not already taken
            if (User::withTrashed()->where('mobile', $mobile)->exists()) {
                return response()->json(['message' => 'This mobile number is already registered.'], 422);
            }

            // Resolve email — if already taken by another user, set null
            $email = !empty($data['email']) ? mb_strtolower(trim($data['email'])) : null;
            if ($email && User::withTrashed()->whereRaw('LOWER(TRIM(email)) = ?', [$email])->exists()) {
                $email = null;
            }

            try {
                $payload = [
                    'name'               => $data['name'],
                    'mobile'             => $mobile,
                    'email'              => $email,
                    'business_name'      => $data['business_name'] ?? null,
                    'role'               => 'seller',
                    'password'           => bcrypt(Str::random(32)),
                    'mobile_verified'    => true,
                    'mobile_verified_at' => now(),
                    'terms_accepted'     => true,
                    'terms_accepted_at'  => now(),
                ];

                $payload['google_id'] = $data['google_id'];
                $payload['email_verified'] = $email ? true : false;
                $payload['email_verified_at'] = $email ? now() : null;

                $user = User::create($payload);
            } catch (QueryException $e) {
                if ($this->isDuplicateKeyException($e, ['users_email_unique', 'email'])) {
                    return response()->json(['message' => 'This email address is already registered.'], 422);
                }
                if ($this->isDuplicateKeyException($e, ['users_mobile_unique', 'mobile'])) {
                    return response()->json(['message' => 'This mobile number is already registered.'], 422);
                }

                // Handle race condition from duplicate requests: if user now exists, recover gracefully.
                $existingUser = User::where('mobile', $mobile)->first();
                if (!$existingUser && !empty($data['google_id'])) {
                    $existingUser = User::where('google_id', $data['google_id'])->first();
                }

                if ($existingUser) {
                    $user = $existingUser;
                    Log::warning('Recovered existing user after create race in Google complete', [
                        'user_id' => $user->id,
                        'mobile' => $mobile,
                        'error' => $e->getMessage(),
                    ]);
                } else {
                    if ($this->isDuplicateKeyException($e)) {
                        return response()->json(['message' => 'Account already exists. Please login instead.'], 422);
                    }
                    Log::error('Google complete registration failed: ' . $e->getMessage());
                    return response()->json(['message' => 'Registration failed. Please try again.'], 500);
                }
            } catch (\Throwable $e) {
                // Handle race condition from duplicate requests: if user now exists, recover gracefully.
                $existingUser = User::where('mobile', $mobile)->first();
                if (!$existingUser && !empty($data['google_id'])) {
                    $existingUser = User::where('google_id', $data['google_id'])->first();
                }

                if ($existingUser) {
                    $user = $existingUser;
                    Log::warning('Recovered existing user after create race in Google complete', [
                        'user_id' => $user->id,
                        'mobile' => $mobile,
                        'error' => $e->getMessage(),
                    ]);
                } else {
                    Log::error('Google complete registration failed: ' . $e->getMessage());
                    return response()->json(['message' => 'Registration failed. Please try again.'], 500);
                }
            }

            try {
                $this->creditService->initializeWallet($user);
            } catch (\Throwable $e) {
                Log::error('Wallet initialization failed during Google registration', [
                    'user_id' => $user->id,
                    'mobile' => $user->mobile,
                    'error' => $e->getMessage(),
                ]);
            }

            try {
                $token = $user->createToken('auth_token')->plainTextToken;
            } catch (\Throwable $e) {
                Log::error('Google registration token creation failed', [
                    'user_id' => $user->id,
                    'mobile' => $user->mobile,
                    'error' => $e->getMessage(),
                ]);

                return response()->json([
                    'action'  => 'registered',
                    'message' => 'Account created, but automatic login failed. Please login with your mobile/password flow.',
                    'user'    => $this->safeUserPayload($user),
                ], 201);
            }

            return response()->json([
                'action'  => 'registered',
                'message' => 'Account created successfully!',
                'user'    => $this->safeUserPayload($user),
                'token'   => $token,
            ], 201);
        } catch (ValidationException $e) {
            throw $e;
        } catch (\Throwable $e) {
            $ref = (string) \Illuminate\Support\Str::uuid();
            Log::error('Unhandled error in completeRegistration', [
                'ref' => $ref,
                'error' => $e->getMessage(),
                'trace' => $e->getTraceAsString(),
            ]);
            return response()->json(['message' => 'Registration failed. Ref: ' . $ref], 500);
        }
    }

    /**
     * Send OTP for Google registration mobile verification.
     * POST /api/auth/google/send-otp
     */
    public function sendMobileOtp(Request $request): JsonResponse
    {
        try {
            $data = $request->validate([
                'mobile' => 'required|string',
            ]);

            $mobile = $this->normalizeLkMobile($data['mobile']);
            if (!$mobile) {
                return response()->json(['message' => 'Invalid mobile number format.'], 422);
            }

            if (User::withTrashed()->where('mobile', $mobile)->exists()) {
                return response()->json(['message' => 'This mobile number is already registered.'], 422);
            }

            $this->otpService->sendOtp($mobile, 'registration');

            return response()->json([
                'message'         => 'OTP sent to your mobile number.',
                'sms_driver_mode' => config('cod.sms_driver'),
            ]);
        } catch (ValidationException $e) {
            throw $e;
        } catch (\Throwable $e) {
            $ref = (string) \Illuminate\Support\Str::uuid();
            Log::error('Unhandled error in sendMobileOtp', [
                'ref' => $ref,
                'error' => $e->getMessage(),
                'trace' => $e->getTraceAsString(),
            ]);
            return response()->json(['message' => 'Failed to send OTP. Ref: ' . $ref], 500);
        }
    }

    private function verifyGoogleToken(string $idToken): ?array
    {
        try {
            $response = Http::timeout(10)->get('https://oauth2.googleapis.com/tokeninfo', [
                'id_token' => $idToken,
            ]);

            if (!$response->successful()) {
                Log::warning('Google token verification failed', ['status' => $response->status(), 'body' => $response->body()]);
                return null;
            }

            $payload = $response->json();

            if (empty($payload['sub'])) {
                Log::warning('Google token missing sub', ['payload' => $payload]);
                return null;
            }

            // Verify audience matches our client ID
            $clientId = config('services.google.client_id');
            if ($clientId && ($payload['aud'] ?? '') !== $clientId) {
                Log::warning('Google token audience mismatch', [
                    'aud'       => $payload['aud'] ?? null,
                    'client_id' => $clientId,
                ]);
                return null;
            }

            return $payload;
        } catch (\Throwable $e) {
            Log::error('Google token verification error: ' . $e->getMessage());
            return null;
        }
    }

    private function normalizeLkMobile(string $raw): ?string
    {
        $digits = preg_replace('/\D+/', '', $raw);
        if (!$digits) {
            return null;
        }

        if (str_starts_with($digits, '94')) {
            $digits = substr($digits, 2);
        }
        if (str_starts_with($digits, '0')) {
            $digits = substr($digits, 1);
        }

        $digits = substr($digits, 0, 9);
        if (strlen($digits) !== 9) {
            return null;
        }

        return '0' . $digits;
    }

    private function safeUserPayload(User $user): User
    {
        try {
            return $user->load(['credit', 'kyc', 'badge', 'score']);
        } catch (\Throwable $e) {
            Log::warning('User relation load failed in GoogleAuthController', [
                'user_id' => $user->id,
                'error' => $e->getMessage(),
            ]);
            return $user;
        }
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

            return true;
        }

        return false;
    }
}
