<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Schema;

class FaceAuthController extends Controller
{
    public function challenge(Request $request): JsonResponse
    {
        if (!config('cod.face_login_enabled', true)) {
            return response()->json(['message' => 'Face login is disabled by platform settings.'], 403);
        }

        $token = bin2hex(random_bytes(24));
        $ttlSeconds = max(30, (int) config('cod.face_login_challenge_ttl_seconds', 120));

        Cache::put($this->challengeCacheKey($token), [
            'ip' => $request->ip(),
            'ua' => substr((string) $request->userAgent(), 0, 255),
            'issued_at' => now()->toIso8601String(),
        ], now()->addSeconds($ttlSeconds));

        return response()->json([
            'challenge_token' => $token,
            'expires_in' => $ttlSeconds,
        ]);
    }

    public function login(Request $request): JsonResponse
    {
        if (!config('cod.face_login_enabled', true)) {
            return response()->json(['message' => 'Face login is disabled by platform settings.'], 403);
        }

        $data = $request->validate([
            'challenge_token' => 'required|string|min:20',
            'descriptor' => 'required|array|size:128',
            'descriptor.*' => 'required|numeric',
            'login' => 'nullable|string',
            'mobile' => 'nullable|string',
            'username' => 'nullable|string',
        ]);

        $challengeKey = $this->challengeCacheKey($data['challenge_token']);
        $challenge = Cache::pull($challengeKey);

        if (!$challenge) {
            return response()->json(['message' => 'Face challenge expired. Please try again.'], 422);
        }

        $identifier = trim((string) ($data['login'] ?? $data['mobile'] ?? $data['username'] ?? ''));
        if ($identifier === '') {
            return response()->json(['message' => 'Mobile number or username is required.'], 422);
        }

        $user = $this->findUserByIdentifier($identifier);
        if (!$user) {
            return response()->json(['message' => 'Invalid login details.'], 422);
        }

        if (!$this->isFaceLoginRoleAllowed($user)) {
            return response()->json(['message' => 'Face login is only available for Super Admin and Seller Admin accounts.'], 403);
        }

        if (!$user->face_login_enabled || empty($user->face_descriptor)) {
            return response()->json(['message' => 'Face login is not set up for this account.'], 422);
        }

        if (in_array($user->status, ['banned', 'suspended'], true)) {
            return response()->json(['message' => 'Your account is restricted. Please contact support.'], 403);
        }

        $storedDescriptor = json_decode((string) $user->face_descriptor, true);
        if (!is_array($storedDescriptor) || count($storedDescriptor) !== 128) {
            Log::warning('Invalid stored face descriptor format', ['user_id' => $user->id]);
            return response()->json(['message' => 'Face profile is corrupted. Please re-enroll your face profile.'], 422);
        }

        $distance = $this->euclideanDistance($storedDescriptor, $data['descriptor']);
        $threshold = (float) config('cod.face_login_threshold', 0.45);

        if ($distance > $threshold) {
            return response()->json([
                'message' => 'Face did not match. Please try with better lighting and camera angle.',
                'distance' => round($distance, 4),
            ], 422);
        }

        $user->forceFill(['face_last_login_at' => now()])->save();

        $token = $user->createToken('auth_token')->plainTextToken;

        return response()->json([
            'message' => 'Face login successful.',
            'user' => $this->safeUserPayload($user),
            'token' => $token,
        ]);
    }

    public function createRemoteSession(Request $request): JsonResponse
    {
        if (!config('cod.face_login_enabled', true)) {
            return response()->json(['message' => 'Face login is disabled by platform settings.'], 403);
        }

        $data = $request->validate([
            'login' => 'required|string|min:3|max:80',
        ]);

        $identifier = trim((string) $data['login']);
        if ($identifier === '') {
            return response()->json(['message' => 'Mobile number or username is required.'], 422);
        }

        $token = bin2hex(random_bytes(24));
        $ttlSeconds = max(60, (int) config('cod.face_remote_session_ttl_seconds', 180));

        Cache::put($this->remoteSessionCacheKey($token), [
            'identifier' => $identifier,
            'status' => 'pending',
            'ip' => $request->ip(),
            'ua' => substr((string) $request->userAgent(), 0, 255),
            'issued_at' => now()->toIso8601String(),
        ], now()->addSeconds($ttlSeconds));

        $frontendUrl = rtrim((string) config('cod.frontend_url', ''), '/');
        $mobileUrl = ($frontendUrl !== '' ? $frontendUrl : rtrim(url('/'), '/')) . '/login/face/mobile?t=' . urlencode($token);

        return response()->json([
            'session_token' => $token,
            'mobile_url' => $mobileUrl,
            'expires_in' => $ttlSeconds,
        ]);
    }

    public function remoteSessionStatus(string $token): JsonResponse
    {
        $session = Cache::get($this->remoteSessionCacheKey($token));

        if (!$session) {
            return response()->json([
                'status' => 'expired',
                'approved' => false,
            ], 404);
        }

        if (($session['status'] ?? 'pending') !== 'approved') {
            return response()->json([
                'status' => 'pending',
                'approved' => false,
            ]);
        }

        return response()->json([
            'status' => 'approved',
            'approved' => true,
            'token' => $session['auth_token'] ?? null,
            'user' => $session['user'] ?? null,
        ]);
    }

    public function remoteVerify(Request $request): JsonResponse
    {
        if (!config('cod.face_login_enabled', true)) {
            return response()->json(['message' => 'Face login is disabled by platform settings.'], 403);
        }

        $data = $request->validate([
            'session_token' => 'required|string|min:20',
            'descriptor' => 'required|array|size:128',
            'descriptor.*' => 'required|numeric',
        ]);

        $cacheKey = $this->remoteSessionCacheKey($data['session_token']);
        $session = Cache::get($cacheKey);

        if (!$session) {
            return response()->json(['message' => 'Face session expired. Please retry from desktop.'], 422);
        }

        $identifier = trim((string) ($session['identifier'] ?? ''));
        if ($identifier === '') {
            return response()->json(['message' => 'Invalid face session.'], 422);
        }

        $user = $this->findUserByIdentifier($identifier);
        if (!$user) {
            return response()->json(['message' => 'Invalid login details.'], 422);
        }

        if (!$this->isFaceLoginRoleAllowed($user)) {
            return response()->json(['message' => 'Face login is only available for Super Admin and Seller Admin accounts.'], 403);
        }

        if (!$user->face_login_enabled || empty($user->face_descriptor)) {
            return response()->json(['message' => 'Face login is not set up for this account.'], 422);
        }

        $storedDescriptor = json_decode((string) $user->face_descriptor, true);
        if (!is_array($storedDescriptor) || count($storedDescriptor) !== 128) {
            return response()->json(['message' => 'Face profile is corrupted. Please re-enroll your face profile.'], 422);
        }

        $distance = $this->euclideanDistance($storedDescriptor, $data['descriptor']);
        $threshold = (float) config('cod.face_login_threshold', 0.45);

        if ($distance > $threshold) {
            return response()->json([
                'message' => 'Face did not match. Please try again with better lighting.',
                'distance' => round($distance, 4),
            ], 422);
        }

        $user->forceFill(['face_last_login_at' => now()])->save();
        $authToken = $user->createToken('auth_token')->plainTextToken;
        $safeUser = $this->safeUserPayload($user);

        $session['status'] = 'approved';
        $session['approved_at'] = now()->toIso8601String();
        $session['auth_token'] = $authToken;
        $session['user'] = $safeUser->toArray();
        Cache::put($cacheKey, $session, now()->addSeconds(max(30, (int) config('cod.face_remote_session_ttl_seconds', 180))));

        return response()->json([
            'message' => 'Face verified. Login successful.',
            'token' => $authToken,
            'user' => $safeUser,
        ]);
    }

    public function status(Request $request): JsonResponse
    {
        $user = $request->user();

        return response()->json([
            'face_login_platform_enabled' => (bool) config('cod.face_login_enabled', true),
            'role_allowed' => $this->isFaceLoginRoleAllowed($user),
            'face_login_enabled' => (bool) $user->face_login_enabled,
            'face_enrolled_at' => optional($user->face_enrolled_at)->toIso8601String(),
        ]);
    }

    public function enroll(Request $request): JsonResponse
    {
        if (!config('cod.face_login_enabled', true)) {
            return response()->json(['message' => 'Face login is disabled by platform settings.'], 403);
        }

        $user = $request->user();

        if (!$this->isFaceLoginRoleAllowed($user)) {
            return response()->json(['message' => 'Only Super Admin and Seller Admin can enroll face login.'], 403);
        }

        $data = $request->validate([
            'descriptor' => 'required|array|size:128',
            'descriptor.*' => 'required|numeric',
        ]);

        $descriptor = array_map(fn ($value) => round((float) $value, 8), $data['descriptor']);

        $user->forceFill([
            'face_descriptor' => json_encode($descriptor),
            'face_login_enabled' => true,
            'face_enrolled_at' => now(),
        ])->save();

        return response()->json([
            'message' => 'Face profile enrolled successfully.',
            'face_login_enabled' => true,
            'face_enrolled_at' => optional($user->face_enrolled_at)->toIso8601String(),
        ]);
    }

    public function remove(Request $request): JsonResponse
    {
        $user = $request->user();

        if (!$this->isFaceLoginRoleAllowed($user)) {
            return response()->json(['message' => 'Only Super Admin and Seller Admin can remove face login.'], 403);
        }

        $user->forceFill([
            'face_descriptor' => null,
            'face_login_enabled' => false,
            'face_enrolled_at' => null,
        ])->save();

        return response()->json(['message' => 'Face profile removed.']);
    }

    private function findUserByIdentifier(string $identifier): ?User
    {
        if ($this->looksLikePhone($identifier)) {
            $variants = $this->mobileVariants($identifier);

            if (!empty($variants)) {
                return User::whereIn('mobile', $variants)->first();
            }

            return User::where('mobile', $this->normalizeMobile($identifier))->first();
        }

        if (Schema::hasColumn('users', 'username')) {
            return User::whereRaw('LOWER(username) = ?', [mb_strtolower($identifier)])->first();
        }

        return User::where('mobile', $this->normalizeMobile($identifier))->first();
    }

    private function isFaceLoginRoleAllowed(User $user): bool
    {
        if ($user->role === 'admin') {
            return $user->admin_role === 'super_admin';
        }

        if ($user->role === 'seller') {
            return $user->seller_role === 'seller_admin';
        }

        return false;
    }

    private function challengeCacheKey(string $token): string
    {
        return 'face_challenge:' . hash('sha256', $token);
    }

    private function remoteSessionCacheKey(string $token): string
    {
        return 'face_remote_session:' . hash('sha256', $token);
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

    private function mobileVariants(string $mobile): array
    {
        $raw = trim($mobile);
        $digits = preg_replace('/\D+/', '', $raw);

        if (!$digits) {
            return array_values(array_unique(array_filter([$raw])));
        }

        $local = $digits;

        if (str_starts_with($local, '94')) {
            $local = substr($local, 2);
        }

        if (str_starts_with($local, '0')) {
            $local = substr($local, 1);
        }

        $local = substr($local, 0, 9);

        if (strlen($local) !== 9) {
            return array_values(array_unique(array_filter([$raw, $digits])));
        }

        return array_values(array_unique(array_filter([
            $raw,
            $digits,
            '0' . $local,
            '94' . $local,
            '+94' . $local,
        ])));
    }

    private function looksLikePhone(string $value): bool
    {
        $digits = preg_replace('/\D+/', '', trim($value));

        if (!$digits) {
            return false;
        }

        return strlen($digits) >= 9 && strlen($digits) <= 12;
    }

    private function euclideanDistance(array $a, array $b): float
    {
        $sum = 0.0;

        for ($i = 0; $i < 128; $i++) {
            $delta = ((float) ($a[$i] ?? 0.0)) - ((float) ($b[$i] ?? 0.0));
            $sum += $delta * $delta;
        }

        return sqrt($sum);
    }

    private function safeUserPayload(User $user): User
    {
        try {
            return $user->load(['credit', 'kyc', 'badge', 'score']);
        } catch (\Throwable $e) {
            Log::warning('User relation load failed in FaceAuthController', [
                'user_id' => $user->id,
                'error' => $e->getMessage(),
            ]);

            return $user;
        }
    }
}
