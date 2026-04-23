<?php

namespace App\Http\Controllers\Seller;

use App\Http\Controllers\Controller;
use App\Models\BroadcastNotification;
use App\Models\NotificationRead;
use Illuminate\Http\Request;

class NotificationController extends Controller
{
    public function index(Request $request)
    {
        $userId = $request->user()->id;

        $notifications = BroadcastNotification::active()
            ->orderByDesc('created_at')
            ->get()
            ->map(fn($n) => [
                'id'         => $n->id,
                'title'      => $n->title,
                'message'    => $n->message,
                'type'       => $n->type,
                'expires_at' => $n->expires_at?->toDateTimeString(),
                'is_read'    => $n->reads()->where('user_id', $userId)->exists(),
                'created_at' => $n->created_at->toDateTimeString(),
            ]);

        $unread = $notifications->where('is_read', false)->count();

        return response()->json(['notifications' => $notifications, 'unread' => $unread]);
    }

    public function markRead(Request $request, $id)
    {
        $userId = $request->user()->id;
        NotificationRead::firstOrCreate(
            ['notification_id' => $id, 'user_id' => $userId],
            ['read_at' => now()]
        );
        return response()->json(['ok' => true]);
    }

    public function markAllRead(Request $request)
    {
        $userId = $request->user()->id;
        $unread = BroadcastNotification::active()
            ->whereDoesntHave('reads', fn($q) => $q->where('user_id', $userId))
            ->pluck('id');

        foreach ($unread as $nid) {
            NotificationRead::firstOrCreate(
                ['notification_id' => $nid, 'user_id' => $userId],
                ['read_at' => now()]
            );
        }
        return response()->json(['ok' => true]);
    }
}
