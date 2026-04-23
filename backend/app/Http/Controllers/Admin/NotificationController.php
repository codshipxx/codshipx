<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\BroadcastNotification;
use App\Models\NotificationRead;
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
            'expires_at' => 'nullable|date|after:now',
        ]);

        $notification = BroadcastNotification::create([
            ...$data,
            'created_by' => $request->user()->id,
        ]);

        return response()->json($notification, 201);
    }

    public function destroy($id)
    {
        BroadcastNotification::findOrFail($id)->delete();
        return response()->json(['message' => 'Deleted']);
    }
}
