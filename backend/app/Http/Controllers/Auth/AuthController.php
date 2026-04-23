<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Mail\WelcomeMail;
use App\Models\User;
use App\Services\CreditService;
use App\Services\OtpService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Mail;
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
            'mobile' => 'required|string',
            'otp'    => 'required|string|size:6',
        ]);

        $data['mobile'] = $this->normalizeMobile($data['mobile']);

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
            $user = User::create([
                'name'               => $regData['name'],
                'mobile'             => $regData['mobile'],
                'email'              => $this->resolveEmail($regData['email'] ?? null),
                'password'           => Hash::make($regData['password']),
                'business_name'      => $regData['business_name'] ?? null,
                'role'               => 'seller',
                'mobile_verified'    => true,
                'mobile_verified_at' => now(),
                'terms_accepted'     => true,
                'terms_accepted_at'  => now(),
            ]);
        }

        $this->creditService->initializeWallet($user);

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
                'user'            => $user->load(['credit', 'badge', 'kyc', 'score']),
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
            'user'    => $user->load(['credit', 'badge', 'kyc', 'score']),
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
            'user'    => $user->fresh()->load(['credit', 'badge', 'kyc', 'score']),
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
            'mobile'   => 'required|string',
            'password' => 'required|string',
        ]);

        $user = User::where('mobile', $data['mobile'])->first();

        if (!$user || !Hash::check($data['password'], $user->password)) {
            throw ValidationException::withMessages([
                'mobile' => 'Invalid mobile number or password.',
            ]);
        }

        if ($user->status === 'banned') {
            return response()->json(['message' => 'Your account has been permanently banned.'], 403);
        }

        if ($user->status === 'suspended') {
            return response()->json(['message' => 'Your account has been suspended. Please contact support.'], 403);
        }

        $user->tokens()->delete(); // Revoke old tokens
        $token = $user->createToken('auth_token')->plainTextToken;

        return response()->json([
            'message' => 'Login successful.',
            'user'    => $user->load(['credit', 'kyc', 'badge', 'score']),
            'token'   => $token,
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

        $user->tokens()->delete();
        $token = $user->createToken('auth_token')->plainTextToken;

        return response()->json([
            'message' => 'Password reset successful.',
            'user' => $user->load(['credit', 'kyc', 'badge', 'score']),
            'token' => $token,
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
        return response()->json($request->user()->load(['credit', 'kyc', 'badge', 'score']));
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
            'user' => $user->fresh()->load(['credit', 'kyc', 'badge', 'score']),
        ]);
    }

    private function normalizeMobile(string $mobile): string
    {
        return preg_replace('/\s+/', '', trim($mobile));
    }

    private function resolveEmail(?string $email): ?string
    {
        if (!$email) return null;
        if (User::where('email', $email)->exists()) return null;
        return $email;
    }
}
