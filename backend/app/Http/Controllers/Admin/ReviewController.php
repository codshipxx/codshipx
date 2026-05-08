<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\BroadcastNotification;
use App\Models\CustomerReview;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ReviewController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $q = CustomerReview::with([
                'seller:id,name,business_name,client_id,mobile',
                'customer:id,mobile,name,email,city,district,avatar_path',
            ])
            ->when($request->status, fn($q) => $q->where('status', $request->status))
            ->when($request->type,   fn($q) => $q->where('type', $request->type))
            ->orderByDesc('created_at');

        return response()->json($q->paginate(25));
    }

    public function show(int $id): JsonResponse
    {
        $review = CustomerReview::with([
            'seller:id,name,business_name,client_id,mobile',
            'customer:id,mobile,name,email,city,district,avatar_path',
        ])->findOrFail($id);
        return response()->json($review);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $data = $request->validate([
            'status' => 'nullable|in:pending,reviewed,resolved,dismissed',
            'admin_note' => 'nullable|string|max:1500',
            'send_warning' => 'nullable|boolean',
            'warning_message' => 'nullable|string|max:1500',
        ]);

        $review = CustomerReview::with(['seller'])->findOrFail($id);
        $review->update([
            'status'     => $data['status'] ?? $review->status,
            'admin_note' => array_key_exists('admin_note', $data) ? $data['admin_note'] : $review->admin_note,
            'resolved_at'=> in_array($data['status'] ?? null, ['resolved', 'dismissed']) ? now() : $review->resolved_at,
        ]);

        if (!empty($data['send_warning']) && $review->seller) {
            $warningBody = trim((string) ($data['warning_message'] ?? ''));
            if ($warningBody === '') {
                $warningBody = sprintf(
                    'A customer complaint (ID %d, type: %s) requires your attention. Please review and resolve it promptly.',
                    (int) $review->id,
                    (string) ($review->complaint_type ?: $review->type)
                );
            }

            BroadcastNotification::create([
                'created_by' => (int) $request->user()->id,
                'title' => 'Customer Complaint Warning',
                'message' => $warningBody,
                'type' => 'warning',
                'audience' => 'seller',
                'target_user_id' => (int) $review->seller_id,
            ]);
        }

        return response()->json($review);
    }
}
