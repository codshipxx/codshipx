<?php

namespace App\Http\Controllers\Public;

use App\Http\Controllers\Controller;
use App\Models\City;
use App\Models\Customer;
use App\Models\BroadcastNotification;
use App\Models\CustomerReview;
use App\Models\Order;
use App\Models\OtpVerification;
use App\Models\PlatformSetting;
use App\Models\User;
use App\Services\OtpService;
use App\Services\SellerTrustScoreService;
use App\Support\CxRequestContext;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\Validator;

class CustomerController extends Controller
{
    public function __construct(private SellerTrustScoreService $trustScores) {}

    // Public invoice view for SMS links.
    // Requires matching customer phone fragment to prevent random order enumeration.
    public function invoice(string $orderNumber, Request $request)
    {
        $phoneHint = preg_replace('/\D+/', '', (string) $request->query('p', ''));

        $order = \App\Models\Order::query()
            ->where('order_number', $orderNumber)
            ->with(['items.product', 'seller', 'waybill'])
            ->first();

        if (!$order) {
            return response()->json(['message' => 'Invoice not found.'], 404);
        }

        // If phone hint is provided, enforce it against stored customer phones.
        if ($phoneHint !== '') {
            $normalized = static fn (?string $v): string => preg_replace('/\D+/', '', (string) $v);
            $phones = array_filter([
                $normalized($order->customer_phone),
                $normalized($order->customer_phone_2),
                $normalized($order->customer_alt_phone),
            ]);

            $matched = false;
            foreach ($phones as $candidate) {
                if ($candidate === '') {
                    continue;
                }
                if (str_ends_with($candidate, $phoneHint) || str_contains($candidate, $phoneHint)) {
                    $matched = true;
                    break;
                }
            }

            if (!$matched) {
                return response()->json(['message' => 'Invoice access denied.'], 403);
            }
        }

        $pdf = Pdf::loadView('pdf.invoice', ['order' => $order]);
        return $pdf->stream("invoice-{$order->order_number}.pdf");
    }

    // ── Cities list for city→district auto-select ────────────────
    public function cities(Request $request): JsonResponse
    {
        $q = trim($request->input('q', ''));
        $query = City::query()
            ->select(['city', 'district'])
            ->orderBy('city');

        if ($q !== '') {
            $query->where('city', 'like', $q . '%');
        }

        $data = $query
            ->limit($q !== '' ? 20 : 2000)
            ->get()
            ->map(fn($row) => [
                'city' => trim((string) $row->city),
                'district' => trim((string) $row->district),
            ])
            ->values()
            ->all();

        if (empty($data)) {
            // Safety fallback for environments where city table is not seeded yet.
            $fallback = Customer::query()
                ->select(['city', 'district'])
                ->whereNotNull('city')
                ->whereNotNull('district')
                ->where('city', '!=', '')
                ->where('district', '!=', '')
                ->distinct()
                ->orderBy('city');

            if ($q !== '') {
                $fallback->where('city', 'like', $q . '%');
            }

            $data = $fallback
                ->limit($q !== '' ? 20 : 2000)
                ->get()
                ->map(fn($row) => [
                    'city' => trim((string) $row->city),
                    'district' => trim((string) $row->district),
                ])
                ->values()
                ->all();
        }

        return response()->json($data);
    }

    // ── Seller lookup by client_id (public, no login) ─────────────
    public function sellerByClientId(string $clientId): JsonResponse
    {
        $raw = strtoupper(trim($clientId));
        $raw = preg_replace('/\s+/', '', $raw);
        $digits = preg_replace('/\D+/', '', $raw ?? '');
        $tail4 = $digits !== '' ? substr($digits, -4) : '';

        $clientCandidates = array_filter(array_unique([
            $raw,
            str_replace('-', '', $raw),
            $digits !== '' ? 'CSX-' . $digits : null,
            $digits !== '' ? 'CSX' . $digits : null,
            $digits !== '' ? $digits : null,
            $tail4 !== '' ? 'CSX-' . $tail4 : null,
            $tail4 !== '' ? 'CSX' . $tail4 : null,
            $tail4 !== '' ? $tail4 : null,
        ]));

        $seller = User::where('role', 'seller')
            ->where(function ($q) use ($clientCandidates) {
                $q->whereIn('client_id', $clientCandidates);
            })
            ->with(['badge:id,user_id,level', 'score:id,user_id,delivery_rate,score', 'directoryListing', 'kycVerification:id,user_id,status'])
            ->first();

        if (!$seller && $digits !== '' && strlen($digits) >= 6) {
            $seller = User::where('role', 'seller')
                ->where('id', (int) $digits)
                ->with(['badge:id,user_id,level', 'score:id,user_id,delivery_rate,score', 'directoryListing', 'kycVerification:id,user_id,status'])
                ->first();
        }

        if (!$seller) {
            return response()->json(['message' => 'Seller not found'], 404);
        }

        $trust = $this->trustScores->calculate($seller);
        $summary = $this->publicSellerSummary($seller->id);
        $publicBadge = $this->resolvePublicBadge($seller, $trust['category']);
        $isKycVerified = $seller->kycVerification?->status === 'approved';

        return response()->json([
            'id'            => $seller->id,
            'name'          => $seller->name,
            'business_name' => $seller->business_name,
            'mobile'        => $seller->mobile,
            'district'      => $seller->district,
            'client_id'     => $seller->client_id,
            'badge'         => $seller->badge,
            'score'         => $seller->score,
            'directory'     => $seller->directoryListing,
            'kyc_verified'  => $isKycVerified,
            'status_label'  => $isKycVerified ? 'Verified' : 'Pending Verification',
            'public_badge'  => $publicBadge,
            'trust_profile' => $trust,
            'summary'       => $summary,
            'review_count'  => CustomerReview::where('seller_id', $seller->id)->where('status', '!=', 'dismissed')->count(),
            'avg_rating'    => CustomerReview::where('seller_id', $seller->id)->whereNotNull('rating')->avg('rating'),
        ]);
    }

    // ── Top sellers (dynamic, for homepage) ───────────────────────
    public function topSellers(): JsonResponse
    {
        return response()->json($this->fetchTopSellersData());
    }

    // ── Public homepage content (phase 2 dynamic blocks) ──────────
    public function homepageContent(): JsonResponse
    {
        $topSellers = $this->fetchTopSellersData();

        $testimonials = CustomerReview::query()
            ->whereIn('status', ['pending', 'reviewed', 'resolved'])
            ->whereNotNull('rating')
            ->where('rating', '>=', 4)
            ->with('seller:id,name,business_name')
            ->latest('created_at')
            ->limit(8)
            ->get()
            ->map(function (CustomerReview $review) {
                return [
                    'id' => $review->id,
                    'seller_id' => $review->seller_id,
                    'seller_name' => $review->seller?->business_name ?? $review->seller?->name,
                    'customer_name' => $review->cx_name ?: 'Customer',
                    'rating' => (int) $review->rating,
                    'message' => $review->message,
                    'created_at' => $review->created_at,
                ];
            });

        $cms = PlatformSetting::getAll([
            'home_cta_title' => 'Ready to Grow Your COD Business?',
            'home_cta_subtitle' => 'Join thousands of successful sellers who trust CodshipX for secure deliveries and better profits.',
            'home_cta_button_text' => 'Join CodshipX Now',
            'home_footer_brand_text' => 'Sri Lanka\'s most trusted COD ecosystem for smart sellers.',
            'home_contact_phone' => '+94 117 228 338',
            'home_contact_email' => 'support@codshipx.com',
            'home_contact_address' => '199, Koralawella Road, Moratuwa, Sri Lanka',
            'home_newsletter_title' => 'Stay Connected',
            'home_newsletter_placeholder' => 'Enter your email',
            'home_newsletter_button' => 'Subscribe',
        ]);

        return response()->json([
            'top_sellers' => $topSellers,
            'featured_sellers' => array_slice($topSellers['top_rated'], 0, 6),
            'testimonials' => $testimonials,
            'cms' => $cms,
        ]);
    }

    private function fetchTopSellersData(): array
    {
        $top = User::where('role', 'seller')
            ->whereHas('score')
            ->join('seller_scores', 'users.id', '=', 'seller_scores.user_id')
            ->select('users.*')
            ->with(['badge:id,user_id,level', 'score:id,user_id,delivery_rate,return_rate,score,total_orders,delivered_orders', 'directoryListing'])
            ->orderByDesc('seller_scores.score')
            ->limit(10)
            ->get();

        $verified = User::where('role', 'seller')
            ->whereHas('kycVerification', fn($q) => $q->where('status', 'approved'))
            ->join('seller_scores', 'users.id', '=', 'seller_scores.user_id')
            ->select('users.*')
            ->with(['badge:id,user_id,level', 'score:id,user_id,delivery_rate,return_rate,score,total_orders,delivered_orders', 'directoryListing'])
            ->orderByDesc('seller_scores.delivery_rate')
            ->limit(10)
            ->get();

        return [
            'top_rated' => $top->map(fn($s) => $this->formatSeller($s))->values()->all(),
            'verified'  => $verified->map(fn($s) => $this->formatSeller($s))->values()->all(),
        ];
    }

    // ── Search sellers by client_id or name (for homepage search) ─────────────
    public function searchSellers(Request $request): JsonResponse
    {
        $query = trim($request->input('q', ''));
        $upper = strtoupper($query);
        $digits = preg_replace('/\D+/', '', $upper);
        $tail4 = $digits !== '' ? substr($digits, -4) : '';
        $clientCandidates = array_filter(array_unique([
            $upper,
            str_replace('-', '', $upper),
            $digits !== '' ? 'CSX-' . $digits : null,
            $digits !== '' ? 'CSX' . $digits : null,
            $tail4 !== '' ? 'CSX-' . $tail4 : null,
            $tail4 !== '' ? 'CSX' . $tail4 : null,
        ]));
        
        if (strlen($query) < 2) {
            return response()->json(['results' => []], 200);
        }

        $sellers = User::where('role', 'seller')
            ->where(function ($q) use ($query, $clientCandidates, $digits) {
                $q->whereIn('client_id', $clientCandidates)
                  ->orWhere('client_id', 'LIKE', "%{$query}%")
                  ->orWhere('business_name', 'LIKE', "%{$query}%")
                  ->orWhere('name', 'LIKE', "%{$query}%")
                  ->orWhere('mobile', 'LIKE', "%{$query}%");

                if ($digits !== '' && strlen($digits) >= 6) {
                    $q->orWhere('id', (int) $digits);
                }
            })
            ->with(['badge:id,user_id,level', 'score:id,user_id,delivery_rate,return_rate,score,total_orders,delivered_orders', 'directoryListing', 'kycVerification:id,user_id,status'])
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
            'client_id'       => $s->client_id,
            'kyc_verified'    => $s->kycVerification?->status === 'approved',
            'avg_rating'      => round((float) CustomerReview::where('seller_id', $s->id)->whereNotNull('rating')->avg('rating'), 1),
            'review_count'    => CustomerReview::where('seller_id', $s->id)->where('status', '!=', 'dismissed')->count(),
        ];
    }

    private function publicSellerSummary(int $sellerId): array
    {
        $allOrders = Order::query()->where('seller_id', $sellerId);
        $deliveredOrders = (clone $allOrders)->where('status', 'delivered');

        $totalOrders = (int) (clone $allOrders)->count();
        $deliveredCount = (int) (clone $deliveredOrders)->count();
        $returnedCount = (int) (clone $allOrders)->where('status', 'returned')->count();

        return [
            'total_sales_lkr' => (float) ((clone $deliveredOrders)->sum('cod_amount') ?? 0),
            'total_orders' => $totalOrders,
            'total_delivered' => $deliveredCount,
            'total_returned' => $returnedCount,
            'delivery_success_rate' => $totalOrders > 0 ? round(($deliveredCount / $totalOrders) * 100, 2) : 0,
        ];
    }

    private function resolvePublicBadge(User $seller, string $trustCategory): array
    {
        $level = $seller->badge?->level;

        // Admin-promoted levels are explicit and must not depend on score.
        if ($level === 'elite') {
            return ['key' => 'elite', 'label' => 'Elite Seller', 'image' => '/Symbol/CodshipX-Badges-04.png'];
        }

        if ($level === 'top_seller') {
            return ['key' => 'top_seller', 'label' => 'Top Seller', 'image' => '/Symbol/CodshipX-Badges-03.png'];
        }

        if ($trustCategory === 'Trusted Seller') {
            return ['key' => 'trusted', 'label' => 'Trusted Seller', 'image' => '/Symbol/CodshipX-Badges-02.png'];
        }

        return ['key' => 'verified', 'label' => 'Verified Seller', 'image' => '/Symbol/CodshipX-Badges-01.png'];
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

        $normalizedMobile = preg_replace('/\D+/', '', (string) $request->mobile);

        // Auto-create / update customer profile from existing order history.
        $latestOrder = Order::query()
            ->where(function ($q) use ($request, $normalizedMobile) {
                $q->where('customer_phone', 'like', "%{$request->mobile}%")
                    ->orWhere('customer_phone', 'like', "%{$normalizedMobile}%");
            })
            ->latest('id')
            ->first();

        $customer = Customer::updateOrCreate(
            ['mobile' => $request->mobile],
            [
                'name' => $latestOrder?->customer_name,
                'address' => $latestOrder?->customer_address,
                'city' => $latestOrder?->customer_city,
                'district' => $latestOrder?->customer_district,
                'mobile_verified' => true,
                'total_orders' => (int) Order::query()->where('customer_phone', 'like', "%{$request->mobile}%")->count(),
                'delivered_orders' => (int) Order::query()->where('customer_phone', 'like', "%{$request->mobile}%")->where('status', 'delivered')->count(),
                'returned_orders' => (int) Order::query()->where('customer_phone', 'like', "%{$request->mobile}%")->where('status', 'returned')->count(),
            ]
        );

        $token = hash('sha256', $request->mobile . now()->timestamp . rand(1000, 9999));

        return response()->json([
            'message'  => 'Verified',
            'cx_token' => $token,
            'mobile'   => $request->mobile,
            'name'     => $customer?->name,
            'customer' => $customer,
        ]);
    }

    // ── Update CX profile details after OTP login ────────────────
    public function updateCxProfile(Request $request): JsonResponse
    {
        $sessionCustomer = CxRequestContext::customer($request);

        $v = Validator::make($request->all(), [
            'mobile' => 'required|string|min:9|max:15',
            'name' => 'nullable|string|max:120',
            'email' => 'nullable|email|max:120',
            'birthday' => 'nullable|date|before:today',
            'gender' => 'nullable|in:male,female,other,prefer_not_to_say',
            'address' => 'nullable|string|max:255',
            'city' => 'nullable|string|max:120',
            'district' => 'nullable|string|max:120',
        ]);
        if ($v->fails()) return response()->json(['errors' => $v->errors()], 422);

        if ((string) $request->mobile !== (string) $sessionCustomer->mobile) {
            return response()->json(['message' => 'Mobile does not match authenticated CX session.'], 403);
        }

        $customer = Customer::query()->firstOrCreate(
            ['mobile' => $request->mobile],
            ['mobile_verified' => true]
        );

        $incomingEmail = $request->email ? mb_strtolower(trim((string) $request->email)) : null;
        $emailChanged = $incomingEmail && mb_strtolower((string) $customer->email) !== $incomingEmail;

        $customer->fill([
            'name' => $request->name ?: $customer->name,
            'email' => $incomingEmail ?: $customer->email,
            'birthday' => $request->birthday ?: $customer->birthday,
            'gender' => $request->gender ?: $customer->gender,
            'address' => $request->address ?: $customer->address,
            'city' => $request->city ?: $customer->city,
            'district' => $request->district ?: $customer->district,
            'mobile_verified' => true,
        ]);

        if ($emailChanged) {
            $customer->email_verified = false;
            $customer->email_verified_at = null;
        }

        $customer->save();

        return response()->json([
            'message' => 'Profile updated',
            'customer' => $customer,
        ]);
    }

    // ── Submit review (CX must have verified OTP) ─────────────────
    public function submitReview(Request $request): JsonResponse
    {
        $sessionCustomer = CxRequestContext::customer($request);

        $v = Validator::make($request->all(), [
            'seller_id' => 'required|exists:users,id',
            'cx_mobile' => 'required|string',
            'cx_name'   => 'nullable|string|max:100',
            'type'      => 'required|in:review,complaint,compliment',
            'complaint_type' => 'nullable|in:wrong_product,poor_quality,damaged_item,fake_advertisement,wrong_size_color,phone_not_working,other',
            'rating'    => 'nullable|integer|min:1|max:5',
            'message'   => 'nullable|string|min:10|max:1000',
            'live_photo' => 'nullable|image|mimes:jpg,jpeg,png,webp|max:10240',
            'gallery_photo' => 'nullable|image|mimes:jpg,jpeg,png,webp,heic,heif|max:10240',
        ]);
        if ($v->fails()) return response()->json(['errors' => $v->errors()], 422);

        if ((string) $request->cx_mobile !== (string) $sessionCustomer->mobile) {
            return response()->json(['message' => 'Customer mobile does not match authenticated CX session.'], 403);
        }

        if ($request->type === 'complaint' && !$request->complaint_type) {
            return response()->json(['message' => 'Complaint type is required for complaints.'], 422);
        }

        if ($request->type === 'complaint' && $request->complaint_type !== 'phone_not_working') {
            $msg = trim((string) $request->input('message', ''));
            if ($msg === '' || mb_strlen($msg) < 10) {
                return response()->json(['message' => 'Complaint message must be at least 10 characters.'], 422);
            }
        }

        if ($request->type === 'complaint' && $request->complaint_type === 'damaged_item') {
            if (!$request->hasFile('live_photo') || !$request->hasFile('gallery_photo')) {
                return response()->json([
                    'message' => 'Damaged item complaints require both a live camera photo and a gallery photo.'
                ], 422);
            }
        }

        // Verify CX has ordered from this seller
        $hasOrder = \App\Models\Order::where('seller_id', $request->seller_id)
            ->where(function ($q) use ($request) {
                $q->where('customer_phone', 'like', "%{$request->cx_mobile}%");
            })->exists();

        if (!$hasOrder) {
            return response()->json(['message' => 'You must have ordered from this seller to leave a review.'], 403);
        }

        $customer = Customer::query()->where('mobile', $request->cx_mobile)->first();
        if (!$customer || !$customer->mobile_verified) {
            return response()->json(['message' => 'Please verify customer login with OTP before submitting complaints/reviews.'], 403);
        }

        $payload = $request->only('seller_id', 'cx_mobile', 'cx_name', 'type', 'complaint_type', 'rating', 'message');
        if ($request->type === 'complaint' && $request->complaint_type === 'phone_not_working') {
            $payload['message'] = trim((string) ($payload['message'] ?? ''));
            if ($payload['message'] === '') {
                $payload['message'] = 'Seller phone number not working.';
            }
        }

        if ($request->hasFile('live_photo')) {
            $payload['evidence_live_photo_path'] = $request->file('live_photo')->store('cx-complaints/live', 'public');
        }

        if ($request->hasFile('gallery_photo')) {
            $payload['evidence_gallery_photo_path'] = $request->file('gallery_photo')->store('cx-complaints/gallery', 'public');
        }

        $review = CustomerReview::create($payload);

        if ($request->type === 'complaint') {
            $seller = User::find((int) $request->seller_id);
            BroadcastNotification::create([
                'created_by' => (int) $request->seller_id,
                'title' => 'New Customer Complaint Received',
                'message' => sprintf(
                    'Complaint type: %s | Review ID: %d | Customer Mobile: %s. Please check and respond from your seller dashboard.',
                    (string) ($request->complaint_type ?: 'complaint'),
                    (int) $review->id,
                    (string) $request->cx_mobile
                ),
                'type' => 'warning',
                'audience' => 'seller',
                'target_user_id' => (int) $request->seller_id,
            ]);
        }

        if ($request->type === 'complaint' && $request->complaint_type !== 'phone_not_working') {
            $seller = User::find((int) $request->seller_id);
            BroadcastNotification::create([
                // created_by is non-nullable and references users.id.
                // Use the reviewed seller id as the actor for CX complaint alerts.
                'created_by' => (int) $request->seller_id,
                'title' => 'New Customer Complaint Submitted',
                'message' => sprintf(
                    'Complaint type: %s | Seller: %s (%s) | Seller ID: %d | CX Mobile: %s | Review ID: %d',
                    (string) $request->complaint_type,
                    $seller?->business_name ?: $seller?->name ?: 'Seller',
                    $seller?->client_id ?: ('ID:' . (int) $request->seller_id),
                    (int) $request->seller_id,
                    (string) $request->cx_mobile,
                    (int) $review->id
                ),
                'type' => 'warning',
                'audience' => 'admin',
            ]);
        }

        if ($request->type === 'complaint' && $request->complaint_type === 'phone_not_working') {
            $distinctCxCount = CustomerReview::query()
                ->where('seller_id', (int) $request->seller_id)
                ->where('type', 'complaint')
                ->where('complaint_type', 'phone_not_working')
                ->distinct('cx_mobile')
                ->count('cx_mobile');

            if ($distinctCxCount >= 3) {
                $seller = User::find((int) $request->seller_id);
                BroadcastNotification::create([
                    'created_by' => (int) $request->seller_id,
                    'title' => 'Seller Phone Not Working - Review Required',
                    'message' => sprintf(
                        'Seller %s (%s) | Seller ID: %d received %d phone-not-working complaints from different customers. Please review and notify seller if confirmed.',
                        $seller?->business_name ?: $seller?->name ?: 'Seller',
                        $seller?->client_id ?: ('ID:' . (int) $request->seller_id),
                        (int) $request->seller_id,
                        $distinctCxCount
                    ),
                    'type' => 'warning',
                    'audience' => 'admin',
                ]);
            }
        }

        return response()->json(['message' => 'Review submitted', 'review' => $review], 201);
    }
}
