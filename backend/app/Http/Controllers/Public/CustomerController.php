<?php

namespace App\Http\Controllers\Public;

use App\Http\Controllers\Controller;
use App\Models\Customer;
use App\Models\CustomerReview;
use App\Models\OtpVerification;
use App\Models\User;
use App\Services\OtpService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;

class CustomerController extends Controller
{
    // ── Cities list for city→district auto-select ────────────────
    public function cities(Request $request): JsonResponse
    {
        $path = storage_path('app/cities.json');
        if (!file_exists($path)) {
            return response()->json([], 200);
        }
        $data = json_decode(file_get_contents($path), true) ?? [];

        // If search query provided, filter
        $q = trim($request->input('q', ''));
        if ($q !== '') {
            $q    = strtolower($q);
            $data = array_values(array_filter($data, fn($c) => str_starts_with(strtolower($c['city']), $q)));
            $data = array_slice($data, 0, 20);
        }

        return response()->json($data);
    }

    // ── Seller lookup by client_id (public, no login) ─────────────
    public function sellerByClientId(string $clientId): JsonResponse
    {
        $seller = User::where('role', 'seller')
            ->where(function ($q) use ($clientId) {
                $q->where('client_id', $clientId)
                  ->orWhere('mobile', $clientId);
            })
            ->with(['badge:id,user_id,level', 'score:id,user_id,delivery_rate,score', 'directoryListing', 'kycVerification:id,user_id,status'])
            ->first();

        if (!$seller) {
            return response()->json(['message' => 'Seller not found'], 404);
        }

        return response()->json([
            'id'            => $seller->id,
            'name'          => $seller->name,
            'business_name' => $seller->business_name,
            'district'      => $seller->district,
            'client_id'     => $seller->client_id,
            'badge'         => $seller->badge,
            'score'         => $seller->score,
            'directory'     => $seller->directoryListing,
            'kyc_verified'  => $seller->kycVerification?->status === 'approved',
            'review_count'  => CustomerReview::where('seller_id', $seller->id)->where('status', '!=', 'dismissed')->count(),
            'avg_rating'    => CustomerReview::where('seller_id', $seller->id)->whereNotNull('rating')->avg('rating'),
        ]);
    }

    // ── Top sellers (dynamic, for homepage) ───────────────────────
    public function topSellers(): JsonResponse
    {
        // Top 10 rated sellers sorted by score (highest first) - via database join for efficiency
        $top = User::where('role', 'seller')
            ->whereHas('score')
            ->join('seller_scores', 'users.id', '=', 'seller_scores.user_id')
            ->select('users.*')
            ->with(['badge:id,user_id,level', 'score:id,user_id,delivery_rate,return_rate,score,total_orders,delivered_orders', 'directoryListing'])
            ->orderByDesc('seller_scores.score')
            ->limit(10)
            ->get();

        // Top 10 verified sellers sorted by delivery rate - via database join for efficiency
        $verified = User::where('role', 'seller')
            ->whereHas('kycVerification', fn($q) => $q->where('status', 'approved'))
            ->join('seller_scores', 'users.id', '=', 'seller_scores.user_id')
            ->select('users.*')
            ->with(['badge:id,user_id,level', 'score:id,user_id,delivery_rate,return_rate,score,total_orders,delivered_orders', 'directoryListing'])
            ->orderByDesc('seller_scores.delivery_rate')
            ->limit(10)
            ->get();

        return response()->json([
            'top_rated' => $top->map(fn($s) => $this->formatSeller($s)),
            'verified'  => $verified->map(fn($s) => $this->formatSeller($s)),
        ]);
    }

    // ── Search sellers by client_id or name (for homepage search) ─────────────
    public function searchSellers(Request $request): JsonResponse
    {
        $query = trim($request->input('q', ''));
        
        if (strlen($query) < 2) {
            return response()->json(['results' => []], 200);
        }

        $sellers = User::where('role', 'seller')
            ->where(function ($q) use ($query) {
                $q->where('client_id', 'LIKE', "%{$query}%")
                  ->orWhere('business_name', 'LIKE', "%{$query}%")
                  ->orWhere('name', 'LIKE', "%{$query}%")
                  ->orWhere('mobile', 'LIKE', "%{$query}%");
            })
            ->with(['badge:id,user_id,level', 'score:id,user_id,delivery_rate,return_rate,score,total_orders,delivered_orders', 'directoryListing'])
            ->limit(10)
            ->get();

        return response()->json([
            'results' => $sellers->map(fn($s) => $this->formatSeller($s)),
        ]);
    }

    private function formatSeller(User $s): array
    {
        return [
            'id'              => $s->id,
            'business_name'   => $s->business_name ?? $s->name,
            'district'        => $s->district,
            'badge_level'     => $s->badge?->level ?? 'verified',
            'score'           => $s->score?->score ?? 0,
            'delivery_rate'   => $s->score?->delivery_rate ?? 0,
            'return_rate'     => $s->score?->return_rate ?? 0,
            'total_orders'    => $s->score?->total_orders ?? 0,
            'delivered_orders'=> $s->score?->delivered_orders ?? 0,
            'category'        => $s->directoryListing?->category,
            'description'     => $s->directoryListing?->description,
            'avg_rating'      => round((float) CustomerReview::where('seller_id', $s->id)->whereNotNull('rating')->avg('rating'), 1),
            'review_count'    => CustomerReview::where('seller_id', $s->id)->where('status', '!=', 'dismissed')->count(),
        ];
    }

    // ── Reviews for a seller (public) ─────────────────────────────
    public function sellerReviews(int $sellerId): JsonResponse
    {
        $reviews = CustomerReview::where('seller_id', $sellerId)
            ->whereIn('status', ['pending', 'reviewed', 'resolved'])
            ->orderByDesc('created_at')
            ->paginate(10);

        return response()->json($reviews);
    }

    // ── Send OTP to CX mobile for review login ────────────────────
    public function sendCxOtp(Request $request): JsonResponse
    {
        $v = Validator::make($request->all(), [
            'mobile' => 'required|string|min:9|max:15',
        ]);
        if ($v->fails()) return response()->json(['errors' => $v->errors()], 422);

        $mobile = $request->mobile;

        // Verify this CX has at least one order
        $hasOrder = \App\Models\Order::where('customer_phone', 'like', "%{$mobile}%")
            ->orWhere('customer_phone', 'like', "%". ltrim($mobile, '0') ."%")
            ->exists();

        if (!$hasOrder) {
            return response()->json(['message' => 'No orders found for this mobile number.'], 403);
        }

        app(OtpService::class)->sendOtp($mobile, 'cx_review');

        return response()->json(['message' => 'OTP sent']);
    }

    // ── Verify CX OTP ─────────────────────────────────────────────
    public function verifyCxOtp(Request $request): JsonResponse
    {
        $v = Validator::make($request->all(), [
            'mobile' => 'required|string',
            'otp'    => 'required|string|size:6',
        ]);
        if ($v->fails()) return response()->json(['errors' => $v->errors()], 422);

        $ok = app(OtpService::class)->verifyOtp($request->mobile, $request->otp, 'cx_review');
        if (!$ok) return response()->json(['message' => 'Invalid or expired OTP'], 422);

        // Get CX profile
        $cx = Customer::where('mobile', $request->mobile)->first();
        $token = hash('sha256', $request->mobile . now()->timestamp . rand(1000, 9999));

        return response()->json([
            'message'  => 'Verified',
            'cx_token' => $token,
            'mobile'   => $request->mobile,
            'name'     => $cx?->name,
        ]);
    }

    // ── Submit review (CX must have verified OTP) ─────────────────
    public function submitReview(Request $request): JsonResponse
    {
        $v = Validator::make($request->all(), [
            'seller_id' => 'required|exists:users,id',
            'cx_mobile' => 'required|string',
            'cx_name'   => 'nullable|string|max:100',
            'type'      => 'required|in:review,complaint,compliment',
            'rating'    => 'nullable|integer|min:1|max:5',
            'message'   => 'required|string|min:10|max:1000',
        ]);
        if ($v->fails()) return response()->json(['errors' => $v->errors()], 422);

        // Verify CX has ordered from this seller
        $hasOrder = \App\Models\Order::where('seller_id', $request->seller_id)
            ->where(function ($q) use ($request) {
                $q->where('customer_phone', 'like', "%{$request->cx_mobile}%");
            })->exists();

        if (!$hasOrder) {
            return response()->json(['message' => 'You must have ordered from this seller to leave a review.'], 403);
        }

        $review = CustomerReview::create($request->only(
            'seller_id', 'cx_mobile', 'cx_name', 'type', 'rating', 'message'
        ));

        return response()->json(['message' => 'Review submitted', 'review' => $review], 201);
    }
}
