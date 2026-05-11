<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\BroadcastNotification;
use App\Models\SellerSmsGateway;
use App\Models\SmsGatewayRequest;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class SmsGatewayRequestController extends Controller
{
    public function index(Request $request)
    {
        $status = $request->query('status');

        return SmsGatewayRequest::query()
            ->with(['seller:id,name,business_name,mobile,email', 'reviewer:id,name'])
            ->when(in_array($status, ['pending', 'approved', 'rejected'], true), fn ($q) => $q->where('status', $status))
            ->latest('id')
            ->paginate(30);
    }

    public function approve(Request $request, int $id)
    {
        $data = $request->validate([
            'driver' => 'required|string|max:60',
            'sender_id' => 'nullable|string|max:60',
            'api_token' => 'nullable|string|max:500',
            'api_key' => 'nullable|string|max:255',
            'api_secret' => 'nullable|string|max:255',
            'is_active' => 'boolean',
            'admin_notes' => 'nullable|string|max:1500',
        ]);

        $smsRequest = SmsGatewayRequest::with('seller')->findOrFail($id);

        DB::transaction(function () use ($data, $request, $smsRequest) {
            $payload = [
                'seller_id' => $smsRequest->seller_id,
                'driver' => $data['driver'],
                'sender_id' => $data['sender_id'] ?? null,
                'is_active' => isset($data['is_active']) ? (bool) $data['is_active'] : true,
            ];

            if (!empty($data['api_token'])) {
                $payload['api_token'] = $data['api_token'];
            }
            if (!empty($data['api_key'])) {
                $payload['api_key'] = $data['api_key'];
            }
            if (!empty($data['api_secret'])) {
                $payload['api_secret'] = $data['api_secret'];
            }

            SellerSmsGateway::updateOrCreate(
                ['seller_id' => $smsRequest->seller_id],
                $payload
            );

            $smsRequest->update([
                'status' => 'approved',
                'admin_notes' => $data['admin_notes'] ?? null,
                'reviewed_by' => $request->user()->id,
                'reviewed_at' => now(),
            ]);

            BroadcastNotification::create([
                'created_by' => $request->user()->id,
                'title' => 'SMS Gateway Approved',
                'message' => 'Your SMS gateway request has been approved. You can now send customer SMS updates from your seller gateway.',
                'type' => 'success',
                'audience' => 'seller',
                'target_user_id' => $smsRequest->seller_id,
            ]);
        });

        return response()->json(['message' => 'SMS gateway request approved and credentials saved.']);
    }

    public function reject(Request $request, int $id)
    {
        $data = $request->validate([
            'admin_notes' => 'required|string|max:1500',
        ]);

        $smsRequest = SmsGatewayRequest::findOrFail($id);
        $smsRequest->update([
            'status' => 'rejected',
            'admin_notes' => $data['admin_notes'],
            'reviewed_by' => $request->user()->id,
            'reviewed_at' => now(),
        ]);

        return response()->json(['message' => 'SMS gateway request rejected.']);
    }
}
