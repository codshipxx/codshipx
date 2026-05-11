<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Mail\CreditAssignedMail;
use App\Models\User;
use App\Services\CreditService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Mail;

class SellerController extends Controller
{
    public function __construct(private CreditService $creditService) {}

    public function index(Request $request): JsonResponse
    {
        $query = User::where('role', 'seller')
            ->withCount('orders')
            ->with(['credit', 'kyc', 'badge', 'score', 'courierAccount']);

        if ($request->search) {
            $query->where(function ($q) use ($request) {
                $q->where('name', 'like', "%{$request->search}%")
                  ->orWhere('mobile', 'like', "%{$request->search}%")
                  ->orWhere('business_name', 'like', "%{$request->search}%");
            });
        }

        if ($request->status) {
            $query->where('status', $request->status);
        }

        if ($request->kyc_status) {
            $query->whereHas('kyc', fn($q) => $q->where('status', $request->kyc_status));
        }

        return response()->json($query->orderBy('created_at', 'desc')->paginate(25));
    }

    public function show(int $id): JsonResponse
    {
        $perPage = max(1, min((int) request()->query('orders_per_page', 10), 50));
        $page = max((int) request()->query('orders_page', 1), 1);

        $user = User::with([
            'credit',
            'kyc.reviewer',
            'badge',
            'score',
            'courierAccount',
        ])->findOrFail($id);

        $orders = $user->orders()
            ->with([
                'waybill',
                'statusLogs' => fn($q) => $q->latest()->limit(50),
            ])
            ->latest()
            ->paginate($perPage, ['*'], 'orders_page', $page);

        $payload = $user->toArray();
        $payload['orders'] = $orders->items();
        $payload['orders_meta'] = [
            'current_page' => $orders->currentPage(),
            'per_page' => $orders->perPage(),
            'total' => $orders->total(),
            'last_page' => $orders->lastPage(),
            'has_more' => $orders->currentPage() < $orders->lastPage(),
        ];

        return response()->json($payload);
    }

    public function assignCredits(Request $request, int $id): JsonResponse
    {
        $data = $request->validate([
            'amount' => 'required|integer|min:1|max:10000',
            'note'   => 'nullable|string|max:255',
        ]);

        $user   = User::findOrFail($id);
        $credit = $this->creditService->assignFreeCredits($user, $data['amount'], $data['note'] ?? '', $request->user()->id);

        // Send credit assigned email
        if ($user->email) {
            try {
                Mail::to($user->email)->send(new CreditAssignedMail($user, $data['amount'], $credit->balance));
            } catch (\Exception $e) {
                \Log::warning('Credit assigned email failed: ' . $e->getMessage());
            }
        }

        return response()->json([
            'message'     => "{$data['amount']} credits assigned to {$user->name}.",
            'new_balance' => $credit->balance,
        ]);
    }

    public function updateStatus(Request $request, int $id): JsonResponse
    {
        $data = $request->validate([
            'status' => 'required|in:active,suspended,banned',
        ]);

        $user = User::findOrFail($id);
        $user->update(['status' => $data['status']]);

        return response()->json(['message' => "Seller status updated to {$data['status']}."]);
    }

    public function dashboard(): JsonResponse
    {
        // Weekly orders for chart (last 7 days)
        $weeklyOrders = collect(range(6, 0))->map(function ($daysAgo) {
            $date = now()->subDays($daysAgo);
            return [
                'day'    => $date->format('D'),
                'orders' => \App\Models\Order::whereDate('created_at', $date)->count(),
            ];
        })->values();

        // Top sellers this month by order count
        $topSellers = User::where('role', 'seller')
            ->withCount(['orders as orders_count' => fn ($q) => $q->whereMonth('created_at', now()->month)])
            ->with(['score:id,user_id,delivery_rate'])
            ->orderByDesc('orders_count')
            ->limit(5)
            ->get()
            ->map(fn ($u) => [
                'id'            => $u->id,
                'name'          => $u->name,
                'business_name' => $u->business_name,
                'orders_count'  => $u->orders_count,
                'delivery_rate' => $u->score->delivery_rate ?? 0,
            ]);

        return response()->json([
            'total_sellers'      => User::where('role', 'seller')->count(),
            'active_sellers'     => User::where('role', 'seller')->where('status', 'active')->count(),
            'pending_sellers'    => 0, // no pending status — sellers are active on creation
            'suspended_sellers'  => User::where('role', 'seller')->where('status', 'suspended')->count(),
            'kyc_pending'        => \App\Models\KycVerification::where('status', 'pending')->count(),
            'total_orders'       => \App\Models\Order::count(),
            'orders_today'       => \App\Models\Order::whereDate('created_at', today())->count(),
            'orders_this_month'  => \App\Models\Order::whereMonth('created_at', now()->month)->count(),
            'credits_issued'     => \App\Models\CreditTransaction::where('type', 'free_assign')->sum('amount'),
            'avg_credit_balance' => round(\App\Models\Credit::avg('balance') ?? 0),
            'weekly_orders'      => $weeklyOrders,
            'top_sellers'        => $topSellers,
        ]);
    }
}
