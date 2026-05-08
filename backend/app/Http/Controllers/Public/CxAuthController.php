<?php

namespace App\Http\Controllers\Public;

use App\Http\Controllers\Controller;
use App\Models\Customer;
use App\Models\CustomerReview;
use App\Models\CustomerSession;
use App\Models\Order;
use App\Support\CxRequestContext;
use App\Services\OtpService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\URL;
use Illuminate\Support\Str;

class CxAuthController extends Controller
{
    public function __construct(private OtpService $otpService) {}

    public function google(Request $request): JsonResponse
    {
        $data = $request->validate([
            'id_token' => 'required|string',
        ]);

        $google = $this->verifyGoogleToken($data['id_token']);
        if (!$google) {
            return response()->json(['message' => 'Invalid Google token.'], 422);
        }

        $googleId = (string) $google['sub'];
        $email = !empty($google['email']) ? mb_strtolower(trim((string) $google['email'])) : null;
        $name = (string) ($google['name'] ?? 'Customer');

        $customer = Customer::query()->where('google_id', $googleId)->first();
        if (!$customer && $email) {
            $customer = Customer::query()->whereRaw('LOWER(TRIM(email)) = ?', [$email])->first();
        }

        if ($customer) {
            if (!$customer->google_id) {
                $customer->google_id = $googleId;
            }
            if ($email && !$customer->email) {
                $customer->email = $email;
            }
            $customer->save();

            [$session, $plainToken] = $this->createSession($customer, $request);

            return response()->json([
                'action' => 'login',
                'message' => 'CX login successful',
                'cx_token' => $plainToken,
                'next_step' => $this->isProfileComplete($customer) ? null : 'profile_completion',
                'customer' => $this->customerPayload($customer),
            ]);
        }

        return response()->json([
            'action' => 'register_required',
            'google_id' => $googleId,
            'email' => $email,
            'name' => $name,
            'avatar' => $google['picture'] ?? null,
            'message' => 'Mobile OTP verification required to complete CX account.',
        ]);
    }

    public function googleSendOtp(Request $request): JsonResponse
    {
        $data = $request->validate([
            'mobile' => 'required|string|min:9|max:15',
        ]);

        $mobile = $this->normalizeMobile($data['mobile']);
        $this->otpService->sendOtp($mobile, 'cx_google_mobile');

        return response()->json([
            'message' => 'OTP sent to mobile number',
            'mobile' => $mobile,
            'sms_driver_mode' => config('cod.sms_driver'),
        ]);
    }

    public function googleComplete(Request $request): JsonResponse
    {
        $data = $request->validate([
            'google_id' => 'required|string',
            'name' => 'required|string|max:120',
            'email' => 'nullable|email|max:120',
            'mobile' => 'required|string|min:9|max:15',
            'otp' => 'required|string|size:6',
        ]);

        $mobile = $this->normalizeMobile($data['mobile']);

        if (!$this->otpService->verifyOtp($mobile, $data['otp'], 'cx_google_mobile')) {
            return response()->json(['message' => 'Invalid or expired OTP'], 422);
        }

        $customer = Customer::query()->firstOrNew(['mobile' => $mobile]);
        $customer->name = $data['name'];
        $customer->google_id = $data['google_id'];
        $customer->email = !empty($data['email']) ? mb_strtolower(trim((string) $data['email'])) : $customer->email;
        $customer->mobile_verified = true;

        if ($customer->exists === false) {
            $this->hydrateOrderStats($customer, $mobile);
        }

        $customer->profile_completed = $this->isProfileComplete($customer);

        $customer->save();

        [$session, $plainToken] = $this->createSession($customer, $request);

        $nextStep = null;
        if ($customer->email && !$customer->email_verified) {
            $this->otpService->sendOtp($customer->email, 'cx_email_verification');
            $nextStep = 'email_verification';
        }

        return response()->json([
            'message' => 'CX account created',
            'cx_token' => $plainToken,
            'next_step' => $this->isProfileComplete($customer) ? $nextStep : 'profile_completion',
            'customer' => $this->customerPayload($customer),
        ], 201);
    }

    public function sendMobileOtp(Request $request): JsonResponse
    {
        $data = $request->validate([
            'mobile' => 'required|string|min:9|max:15',
        ]);

        $mobile = $this->normalizeMobile($data['mobile']);
        $this->otpService->sendOtp($mobile, 'cx_login');

        return response()->json([
            'message' => 'OTP sent',
            'mobile' => $mobile,
            'sms_driver_mode' => config('cod.sms_driver'),
        ]);
    }

    public function verifyMobileOtp(Request $request): JsonResponse
    {
        $data = $request->validate([
            'mobile' => 'required|string|min:9|max:15',
            'otp' => 'required|string|size:6',
        ]);

        $mobile = $this->normalizeMobile($data['mobile']);

        if (!$this->otpService->verifyOtp($mobile, $data['otp'], 'cx_login')) {
            return response()->json(['message' => 'Invalid or expired OTP'], 422);
        }

        $customer = Customer::query()->firstOrNew(['mobile' => $mobile]);
        $customer->mobile_verified = true;

        if ($customer->exists === false) {
            $this->hydrateOrderStats($customer, $mobile);
        }

        if (!$customer->name) {
            $latestOrder = Order::query()->where('customer_phone', 'like', "%{$mobile}%")->latest('id')->first();
            if ($latestOrder) {
                $customer->name = $latestOrder->customer_name;
                $customer->address = $latestOrder->customer_address;
                $customer->city = $latestOrder->customer_city;
                $customer->district = $latestOrder->customer_district;
            }
        }

        $customer->profile_completed = $this->isProfileComplete($customer);

        $customer->save();

        [$session, $plainToken] = $this->createSession($customer, $request);

        $nextStep = null;
        if ($customer->email && !$customer->email_verified) {
            $this->otpService->sendOtp($customer->email, 'cx_email_verification');
            $nextStep = 'email_verification';
        }

        return response()->json([
            'message' => 'Verified',
            'cx_token' => $plainToken,
            'next_step' => $this->isProfileComplete($customer) ? $nextStep : 'profile_completion',
            'customer' => $this->customerPayload($customer),
        ]);
    }

    public function login(Request $request): JsonResponse
    {
        $data = $request->validate([
            'login' => 'required|string|max:120',
            'password' => 'required|string|min:6|max:120',
        ]);

        $login = trim((string) $data['login']);
        $lockoutKey = $this->loginRateLimitKey($request, $login);

        if (RateLimiter::tooManyAttempts($lockoutKey, 5)) {
            $seconds = RateLimiter::availableIn($lockoutKey);

            $this->logSecurityEvent('cx.login.locked', $request, null, [
                'login' => $login,
                'retry_after_seconds' => $seconds,
            ]);

            return response()->json([
                'message' => 'Too many failed login attempts. Try again later.',
                'retry_after_seconds' => $seconds,
            ], 429);
        }

        $customer = Customer::query()
            ->whereRaw('LOWER(username) = ?', [mb_strtolower($login)])
            ->orWhere('mobile', $this->normalizeMobile($login))
            ->first();

        if (!$customer || !$customer->password || !Hash::check($data['password'], $customer->password)) {
            $attempts = RateLimiter::hit($lockoutKey, 15 * 60);

            $this->logSecurityEvent('cx.login.failed', $request, $customer, [
                'login' => $login,
                'attempts' => $attempts,
                'attempts_remaining' => max(0, 5 - $attempts),
            ]);

            return response()->json(['message' => 'Invalid credentials'], 422);
        }

        RateLimiter::clear($lockoutKey);

        [$session, $plainToken] = $this->createSession($customer, $request);

        return response()->json([
            'message' => 'CX login successful',
            'cx_token' => $plainToken,
            'next_step' => $this->isProfileComplete($customer) ? null : 'profile_completion',
            'customer' => $this->customerPayload($customer),
        ]);
    }

    public function completeProfile(Request $request): JsonResponse
    {
        $customer = CxRequestContext::customer($request);

        $data = $request->validate([
            'name' => 'required|string|max:120',
            'email' => 'required|email|max:120',
            'birthday' => 'required|date|before:today',
            'gender' => 'required|in:male,female,other,prefer_not_to_say',
            'address' => 'nullable|string|max:255',
            'city' => 'nullable|string|max:120',
            'district' => 'nullable|string|max:120',
            'username' => 'required|string|min:4|max:60',
            'password' => 'nullable|string|min:6|max:120|confirmed',
        ]);

        $username = mb_strtolower(trim((string) $data['username']));
        $usernameTaken = Customer::query()
            ->where('id', '!=', $customer->id)
            ->whereRaw('LOWER(username) = ?', [$username])
            ->exists();

        if ($usernameTaken) {
            return response()->json(['message' => 'Username is already taken'], 422);
        }

        $customer->name = $data['name'];
        $customer->email = mb_strtolower(trim((string) $data['email']));
        $customer->birthday = $data['birthday'];
        $customer->gender = $data['gender'];
        $customer->address = $data['address'] ?? $customer->address;
        $customer->city = $data['city'] ?? $customer->city;
        $customer->district = $data['district'] ?? $customer->district;
        $customer->username = $username;

        if (!empty($data['password'])) {
            $customer->password = Hash::make($data['password']);
        }

        $customer->profile_completed = $this->isProfileComplete($customer);
        $customer->save();

        return response()->json([
            'message' => 'Profile completed successfully',
            'customer' => $this->customerPayload($customer),
        ]);
    }

    public function sendPasswordResetOtp(Request $request): JsonResponse
    {
        $data = $request->validate([
            'login' => 'required|string|max:120',
        ]);

        $login = trim((string) $data['login']);
        $mobile = $this->normalizeMobile($login);

        $customer = Customer::query()
            ->whereRaw('LOWER(username) = ?', [mb_strtolower($login)])
            ->orWhere('mobile', $mobile)
            ->first();

        if (!$customer) {
            $this->logSecurityEvent('cx.password_reset.request_missing_customer', $request, null, [
                'login' => $login,
            ]);

            return response()->json(['message' => 'Customer not found'], 404);
        }

        $this->otpService->sendOtp($customer->mobile, 'cx_password_reset');

        $this->logSecurityEvent('cx.password_reset.otp_sent', $request, $customer, [
            'login' => $login,
        ]);

        return response()->json([
            'message' => 'Password reset OTP sent',
            'mobile' => $customer->mobile,
        ]);
    }

    public function resetPassword(Request $request): JsonResponse
    {
        $data = $request->validate([
            'login' => 'required|string|max:120',
            'otp' => 'required|string|size:6',
            'password' => 'required|string|min:6|max:120|confirmed',
        ]);

        $login = trim((string) $data['login']);
        $mobile = $this->normalizeMobile($login);

        $customer = Customer::query()
            ->whereRaw('LOWER(username) = ?', [mb_strtolower($login)])
            ->orWhere('mobile', $mobile)
            ->first();

        if (!$customer) {
            return response()->json(['message' => 'Customer not found'], 404);
        }

        if (!$this->otpService->verifyOtp($customer->mobile, $data['otp'], 'cx_password_reset')) {
            $this->logSecurityEvent('cx.password_reset.failed_otp', $request, $customer, [
                'login' => $login,
            ]);

            return response()->json(['message' => 'Invalid or expired OTP'], 422);
        }

        $customer->password = Hash::make($data['password']);
        $customer->save();

        $this->logSecurityEvent('cx.password_reset.completed', $request, $customer, [
            'login' => $login,
        ]);

        return response()->json(['message' => 'Password updated successfully']);
    }

    public function sendEmailOtp(Request $request): JsonResponse
    {
        $customer = CxRequestContext::customer($request);

        $data = $request->validate([
            'email' => 'required|email|max:120',
        ]);

        $email = mb_strtolower(trim((string) $data['email']));
        $customer->email = $email;
        $customer->email_verified = false;
        $customer->save();

        $this->otpService->sendOtp($email, 'cx_email_verification');

        return response()->json([
            'message' => 'Email OTP sent',
            'email' => $email,
        ]);
    }

    public function verifyEmailOtp(Request $request): JsonResponse
    {
        $customer = CxRequestContext::customer($request);

        $data = $request->validate([
            'otp' => 'required|string|size:6',
        ]);

        if (!$customer->email) {
            return response()->json(['message' => 'No email to verify'], 422);
        }

        if (!$this->otpService->verifyOtp($customer->email, $data['otp'], 'cx_email_verification')) {
            return response()->json(['message' => 'Invalid or expired email OTP'], 422);
        }

        $customer->email_verified = true;
        $customer->email_verified_at = now();
        $customer->save();

        return response()->json([
            'message' => 'Email verified',
            'customer' => $this->customerPayload($customer),
        ]);
    }

    public function me(Request $request): JsonResponse
    {
        $customer = CxRequestContext::customer($request);

        $this->hydrateOrderStats($customer, $customer->mobile);
        $customer->save();

        return response()->json([
            'customer' => $this->customerPayload($customer),
        ]);
    }

    public function orders(Request $request): JsonResponse
    {
        $customer = CxRequestContext::customer($request);

        $mobile = $customer->mobile;
        $digits = preg_replace('/\D+/', '', (string) $mobile);

        $orders = Order::query()
            ->select([
                'id', 'order_number', 'seller_id', 'customer_name',
                'customer_phone', 'customer_city', 'customer_district',
                'cod_amount', 'status', 'created_at', 'delivered_at',
            ])
            ->where(function ($q) use ($mobile, $digits) {
                $q->where('customer_phone', 'like', "%{$mobile}%")
                    ->orWhere('customer_phone_2', 'like', "%{$mobile}%")
                    ->orWhere('customer_alt_phone', 'like', "%{$mobile}%");

                if ($digits !== '') {
                    $q->orWhere('customer_phone', 'like', "%{$digits}%")
                        ->orWhere('customer_phone_2', 'like', "%{$digits}%")
                        ->orWhere('customer_alt_phone', 'like', "%{$digits}%");
                }
            })
            ->with('seller:id,name,business_name,client_id')
            ->latest('id')
            ->limit(50)
            ->get();

        return response()->json([
            'orders' => $orders,
            'total' => (int) $orders->count(),
        ]);
    }

    public function complaints(Request $request): JsonResponse
    {
        $customer = CxRequestContext::customer($request);

        $reviews = CustomerReview::query()
            ->where('cx_mobile', $customer->mobile)
            ->with('seller:id,name,business_name,client_id')
            ->latest('id')
            ->limit(100)
            ->get()
            ->map(function (CustomerReview $review) {
                return [
                    'id' => (int) $review->id,
                    'type' => $review->type,
                    'complaint_type' => $review->complaint_type,
                    'rating' => $review->rating,
                    'message' => $review->message,
                    'status' => $review->status,
                    'admin_note' => $review->admin_note,
                    'resolved_at' => optional($review->resolved_at)?->toIso8601String(),
                    'created_at' => optional($review->created_at)?->toIso8601String(),
                    'evidence_live_photo_url' => $this->storageUrl($review->evidence_live_photo_path),
                    'evidence_gallery_photo_url' => $this->storageUrl($review->evidence_gallery_photo_path),
                    'seller' => [
                        'id' => $review->seller?->id,
                        'name' => $review->seller?->name,
                        'business_name' => $review->seller?->business_name,
                        'client_id' => $review->seller?->client_id,
                    ],
                ];
            })
            ->values();

        return response()->json([
            'complaints' => $reviews,
            'total' => (int) $reviews->count(),
        ]);
    }

    public function uploadAvatar(Request $request): JsonResponse
    {
        $customer = CxRequestContext::customer($request);

        $data = $request->validate([
            'avatar' => 'required|image|mimes:jpg,jpeg,png,webp|max:10240',
        ]);

        if ($customer->avatar_path) {
            Storage::disk('public')->delete($customer->avatar_path);
        }

        $customer->avatar_path = $data['avatar']->store('cx/avatar', 'public');
        $customer->save();

        return response()->json([
            'message' => 'Avatar updated successfully',
            'customer' => $this->customerPayload($customer),
        ]);
    }

    public function deleteAvatar(Request $request): JsonResponse
    {
        $customer = CxRequestContext::customer($request);

        if ($customer->avatar_path) {
            Storage::disk('public')->delete($customer->avatar_path);
            $customer->avatar_path = null;
            $customer->save();
        }

        return response()->json([
            'message' => 'Avatar removed successfully',
            'customer' => $this->customerPayload($customer),
        ]);
    }

    public function asset(Request $request)
    {
        $path = ltrim((string) $request->query('path', ''), '/');

        if ($path === '') {
            abort(404);
        }

        $allowedPrefixes = [
            'cx/avatar/',
            'cx-complaints/live/',
            'cx-complaints/gallery/',
        ];

        $allowed = false;
        foreach ($allowedPrefixes as $prefix) {
            if (str_starts_with($path, $prefix)) {
                $allowed = true;
                break;
            }
        }

        if (!$allowed || !Storage::disk('public')->exists($path)) {
            abort(404);
        }

        return Storage::disk('public')->response($path);
    }

    public function logout(Request $request): JsonResponse
    {
        $session = CxRequestContext::session($request);
        $customer = CxRequestContext::customer($request);

        $session->revoked_at = now();
        $session->save();

        $this->logSecurityEvent('cx.session.logout', $request, $customer, [
            'session_id' => $session->id,
        ]);

        return response()->json(['message' => 'Logged out']);
    }

    public function sessions(Request $request): JsonResponse
    {
        $currentSession = CxRequestContext::session($request);
        $customer = CxRequestContext::customer($request);

        $sessions = CustomerSession::query()
            ->where('customer_id', $customer->id)
            ->whereNull('revoked_at')
            ->where(function ($q) {
                $q->whereNull('expires_at')->orWhere('expires_at', '>', now());
            })
            ->orderByDesc('last_seen_at')
            ->orderByDesc('created_at')
            ->get()
            ->map(fn (CustomerSession $s) => $this->serializeSession($s, (int) $currentSession->id))
            ->values();

        return response()->json([
            'sessions' => $sessions,
        ]);
    }

    public function revokeSession(Request $request, int $sessionId): JsonResponse
    {
        $currentSession = CxRequestContext::session($request);
        $customer = CxRequestContext::customer($request);

        if ((int) $currentSession->id === (int) $sessionId) {
            return response()->json(['message' => 'Use logout to revoke current session.'], 422);
        }

        $target = CustomerSession::query()
            ->where('id', $sessionId)
            ->where('customer_id', $customer->id)
            ->whereNull('revoked_at')
            ->first();

        if (!$target) {
            return response()->json(['message' => 'Session not found'], 404);
        }

        $target->revoked_at = now();
        $target->save();

        $this->logSecurityEvent('cx.session.revoked', $request, $customer, [
            'session_id' => $currentSession->id,
            'target_session_id' => $target->id,
        ]);

        return response()->json(['message' => 'Session revoked']);
    }

    public function revokeOtherSessions(Request $request): JsonResponse
    {
        $currentSession = CxRequestContext::session($request);
        $customer = CxRequestContext::customer($request);

        $revoked = CustomerSession::query()
            ->where('customer_id', $customer->id)
            ->where('id', '!=', $currentSession->id)
            ->whereNull('revoked_at')
            ->update(['revoked_at' => now()]);

        $this->logSecurityEvent('cx.session.revoke_others', $request, $customer, [
            'session_id' => $currentSession->id,
            'revoked_count' => $revoked,
        ]);

        return response()->json(['message' => 'Other sessions revoked']);
    }

    private function verifyGoogleToken(string $idToken): ?array
    {
        try {
            $response = Http::timeout(10)->get('https://oauth2.googleapis.com/tokeninfo', [
                'id_token' => $idToken,
            ]);

            if (!$response->successful()) {
                return null;
            }

            $payload = $response->json();
            if (empty($payload['sub'])) {
                return null;
            }

            $clientId = config('services.google.client_id');
            if ($clientId && ($payload['aud'] ?? '') !== $clientId) {
                return null;
            }

            return $payload;
        } catch (\Throwable) {
            return null;
        }
    }

    private function createSession(Customer $customer, Request $request): array
    {
        $plainToken = 'cx_' . Str::random(80);
        $tokenHash = hash('sha256', $plainToken);

        $session = CustomerSession::create([
            'customer_id' => $customer->id,
            'token_hash' => $tokenHash,
            'ip_address' => $request->ip(),
            'user_agent' => (string) $request->userAgent(),
            'last_seen_at' => now(),
            'expires_at' => now()->addDays(30),
        ]);

        return [$session, $plainToken];
    }

    private function logSecurityEvent(string $event, Request $request, ?Customer $customer = null, array $context = []): void
    {
        $payload = array_merge([
            'event' => $event,
            'customer_id' => $customer?->id,
            'customer_mobile' => $customer?->mobile,
            'customer_username' => $customer?->username,
            'ip_address' => $request->ip(),
            'user_agent' => (string) $request->userAgent(),
        ], $context);

        if (str_contains($event, '.failed') || str_contains($event, '.locked')) {
            Log::warning('CX security event', $payload);
            return;
        }

        Log::info('CX security event', $payload);
    }

    private function normalizeMobile(string $raw): string
    {
        $digits = preg_replace('/\D+/', '', (string) $raw);
        if ($digits === '') {
            return '';
        }
        if (str_starts_with($digits, '94')) {
            $digits = substr($digits, 2);
        }
        if (str_starts_with($digits, '0')) {
            $digits = substr($digits, 1);
        }
        return '0' . substr($digits, 0, 9);
    }

    private function hydrateOrderStats(Customer $customer, string $mobile): void
    {
        $customer->total_orders = (int) Order::query()->where('customer_phone', 'like', "%{$mobile}%")->count();
        $customer->delivered_orders = (int) Order::query()->where('customer_phone', 'like', "%{$mobile}%")->where('status', 'delivered')->count();
        $customer->returned_orders = (int) Order::query()->where('customer_phone', 'like', "%{$mobile}%")->where('status', 'returned')->count();
    }

    private function isProfileComplete(Customer $customer): bool
    {
        $hasIdentity = !empty($customer->name) && !empty($customer->email) && !empty($customer->birthday) && !empty($customer->gender);
        $hasCredentials = !empty($customer->username) && !empty($customer->password);
        return $hasIdentity && $hasCredentials;
    }

    private function loginRateLimitKey(Request $request, string $login): string
    {
        return 'cx-login:' . sha1(mb_strtolower(trim($login)) . '|' . (string) $request->ip());
    }

    private function serializeSession(CustomerSession $session, int $currentSessionId): array
    {
        return [
            'id' => (int) $session->id,
            'is_current' => (int) $session->id === $currentSessionId,
            'ip_address' => $session->ip_address,
            'user_agent' => $session->user_agent,
            'created_at' => optional($session->created_at)?->toIso8601String(),
            'last_seen_at' => optional($session->last_seen_at)?->toIso8601String(),
            'expires_at' => optional($session->expires_at)?->toIso8601String(),
        ];
    }

    private function storageUrl(?string $path): ?string
    {
        if (!$path) {
            return null;
        }

        return URL::to('/api/public/cx/asset') . '?path=' . rawurlencode($path);
    }

    private function customerPayload(Customer $customer): array
    {
        $data = $customer->toArray();
        $data['avatar_url'] = $this->storageUrl($customer->avatar_path);
        return $data;
    }
}
