<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\BroadcastNotification;
use App\Models\NotificationRead;
use App\Models\User;
use Illuminate\Http\Request;

class NotificationController extends Controller
{
    public function index()
    {
        return BroadcastNotification::with('reads')
            ->orderByDesc('created_at')
            ->get()
            ->map(fn($n) => [
                'id'         => $n->id,
                'title'      => $n->title,
                'message'    => $n->message,
                'type'       => $n->type,
                'audience'   => $n->audience,
                'expires_at' => $n->expires_at?->toDateTimeString(),
                'read_count' => $n->reads->count(),
                'created_at' => $n->created_at->toDateTimeString(),
            ]);
    }

    public function store(Request $request)
    {
        $data = $request->validate([
            'title'      => 'required|string|max:200',
            'message'    => 'required|string|max:2000',
            'type'       => 'in:info,warning,success,urgent',
            'audience'   => 'nullable|in:seller,admin,all',
            'expires_at' => 'nullable|date|after:now',
        ]);

        $notification = BroadcastNotification::create([
            ...$data,
            'audience' => $data['audience'] ?? 'seller',
            'created_by' => $request->user()->id,
        ]);

        return response()->json($notification, 201);
    }

    public function destroy($id)
    {
        BroadcastNotification::findOrFail($id)->delete();
        return response()->json(['message' => 'Deleted']);
    }

    /**
     * Admin inbox — notifications sent TO admin (audience = admin).
     */
    public function inbox(Request $request)
    {
        $userId = $request->user()->id;

        $notifications = BroadcastNotification::where('audience', 'admin')
            ->orderByDesc('created_at')
            ->take(60)
            ->get()
            ->map(fn($n) => [
                'id'         => $n->id,
                'title'      => $n->title,
                'message'    => $n->message,
                'type'       => $n->type,
                'audience'   => $n->audience,
                'created_at' => $n->created_at->toDateTimeString(),
                'is_read'    => $n->reads()->where('user_id', $userId)->exists(),
            ]);

        return response()->json([
            'notifications' => $notifications,
            'unread'        => $notifications->where('is_read', false)->count(),
        ]);
    }

    /**
     * Mark a single admin-inbox notification as read.
     */
    public function markRead(Request $request, $id)
    {
        $userId = $request->user()->id;
        BroadcastNotification::findOrFail($id); // 404 guard
        NotificationRead::firstOrCreate(
            ['notification_id' => $id, 'user_id' => $userId],
            ['read_at' => now()]
        );
        return response()->json(['ok' => true]);
    }

    /**
     * Mark all admin-inbox notifications as read.
     */
    public function markAllRead(Request $request)
    {
        $userId = $request->user()->id;
        $ids = BroadcastNotification::where('audience', 'admin')
            ->whereDoesntHave('reads', fn($q) => $q->where('user_id', $userId))
            ->pluck('id');

        foreach ($ids as $nid) {
            NotificationRead::firstOrCreate(
                ['notification_id' => $nid, 'user_id' => $userId],
                ['read_at' => now()]
            );
        }
        return response()->json(['ok' => true]);
    }

    /**
     * Send a targeted notification to a specific seller.
     */
    public function notifySeller(Request $request)
    {
        $data = $request->validate([
            'seller_id' => 'required|integer|exists:users,id',
            'title' => 'required|string|max:200',
            'message' => 'required|string|max:2000',
            'type' => 'nullable|in:info,warning,success,urgent',
            'expires_at' => 'nullable|date|after:now',
        ]);

        $seller = User::query()->findOrFail((int) $data['seller_id']);

        $notification = BroadcastNotification::create([
            'created_by' => $request->user()->id,
            'title' => $data['title'],
            'message' => $data['message'],
            'type' => $data['type'] ?? 'warning',
            'audience' => 'seller',
            'target_user_id' => $seller->id,
            'expires_at' => $data['expires_at'] ?? null,
        ]);

        return response()->json([
            'message' => 'Notification sent to seller',
            'notification' => $notification,
        ], 201);
    }
}
