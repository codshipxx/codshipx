<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Services\CreditService;
use App\Services\OtpService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;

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
        $data = $request->validate([
            'id_token' => 'required|string',
        ]);

        // Verify token with Google
        $googleUser = $this->verifyGoogleToken($data['id_token']);
        if (!$googleUser) {
            return response()->json(['message' => 'Invalid Google token.'], 422);
        }

        $googleId = $googleUser['sub'];
        $email    = $googleUser['email'] ?? null;
        $name     = $googleUser['name'] ?? 'Google User';

        // Check if user exists by google_id or email
        $user = User::where('google_id', $googleId)->first()
            ?? ($email ? User::where('email', $email)->first() : null);

        if ($user) {
            // Existing user — update google_id if needed and log in
            if (!$user->google_id) {
                $user->update(['google_id' => $googleId, 'email_verified' => true, 'email_verified_at' => now()]);
            }

            if ($user->status === 'banned') {
                return response()->json(['message' => 'Your account has been permanently banned.'], 403);
            }

            $user->tokens()->delete();
            $token = $user->createToken('auth_token')->plainTextToken;

            return response()->json([
                'action' => 'login',
                'message' => 'Login successful.',
                'user'  => $user->load(['credit', 'kyc', 'badge', 'score']),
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
    }

    /**
     * Complete Google registration after mobile OTP verified.
     * POST /api/auth/google/complete
     */
    public function completeRegistration(Request $request): JsonResponse
    {
        $data = $request->validate([
            'google_id'     => 'required|string',
            'email'         => 'nullable|email',
            'name'          => 'required|string|max:100',
            'mobile'        => ['required', 'string', 'regex:/^(\+94|0)[0-9]{9}$/'],
            'business_name' => 'nullable|string|max:150',
            'otp'           => 'required|string|size:6',
        ]);

        $mobile = preg_replace('/\s+/', '', trim($data['mobile']));

        // Verify OTP
        if (!$this->otpService->verifyOtp($mobile, $data['otp'], 'registration')) {
            return response()->json(['message' => 'Invalid or expired OTP.'], 422);
        }

        // Check mobile not already taken
        if (User::where('mobile', $mobile)->exists()) {
            return response()->json(['message' => 'This mobile number is already registered.'], 422);
        }

        // Resolve email — if already taken by another user, set null
        $email = !empty($data['email']) ? $data['email'] : null;
        if ($email && User::where('email', $email)->exists()) {
            $email = null;
        }

        try {
            $user = User::create([
                'name'               => $data['name'],
                'mobile'             => $mobile,
                'email'              => $email,
                'google_id'          => $data['google_id'],
                'business_name'      => $data['business_name'] ?? null,
                'role'               => 'seller',
                'password'           => bcrypt(Str::random(32)),
                'mobile_verified'    => true,
                'mobile_verified_at' => now(),
                'email_verified'     => $email ? true : false,
                'email_verified_at'  => $email ? now() : null,
                'terms_accepted'     => true,
                'terms_accepted_at'  => now(),
            ]);
        } catch (\Throwable $e) {
            Log::error('Google complete registration failed: ' . $e->getMessage());
            return response()->json(['message' => 'Registration failed. Please try again.'], 500);
        }

        $this->creditService->initializeWallet($user);

        $token = $user->createToken('auth_token')->plainTextToken;

        return response()->json([
            'action'  => 'registered',
            'message' => 'Account created successfully!',
            'user'    => $user->load(['credit', 'kyc', 'badge', 'score']),
            'token'   => $token,
        ], 201);
    }

    /**
     * Send OTP for Google registration mobile verification.
     * POST /api/auth/google/send-otp
     */
    public function sendMobileOtp(Request $request): JsonResponse
    {
        $data = $request->validate([
            'mobile' => ['required', 'string', 'regex:/^(\+94|0)[0-9]{9}$/'],
        ]);

        $mobile = preg_replace('/\s+/', '', trim($data['mobile']));

        if (User::where('mobile', $mobile)->exists()) {
            return response()->json(['message' => 'This mobile number is already registered.'], 422);
        }

        $this->otpService->sendOtp($mobile, 'registration');

        return response()->json([
            'message'         => 'OTP sent to your mobile number.',
            'sms_driver_mode' => config('cod.sms_driver'),
        ]);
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
}
