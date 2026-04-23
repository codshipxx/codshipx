<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\CustomerReview;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class ReviewController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $q = CustomerReview::with('seller:id,name,business_name')
            ->when($request->status, fn($q) => $q->where('status', $request->status))
            ->when($request->type,   fn($q) => $q->where('type', $request->type))
            ->orderByDesc('created_at');

        return response()->json($q->paginate(25));
    }

    public function show(int $id): JsonResponse
    {
        $review = CustomerReview::with('seller:id,name,business_name')->findOrFail($id);
        return response()->json($review);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $review = CustomerReview::findOrFail($id);
        $review->update([
            'status'     => $request->status ?? $review->status,
            'admin_note' => $request->admin_note ?? $review->admin_note,
            'resolved_at'=> in_array($request->status, ['resolved', 'dismissed']) ? now() : $review->resolved_at,
        ]);
        return response()->json($review);
    }
}
