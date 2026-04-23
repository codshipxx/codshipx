<?php

namespace App\Http\Controllers\Seller;

use App\Http\Controllers\Controller;
use App\Models\SellerSmsGateway;
use App\Services\SmsService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class SmsGatewayController extends Controller
{
    public function show(Request $request): JsonResponse
    {
        $gateway = SellerSmsGateway::where('seller_id', $request->user()->id)->first();

        if (!$gateway) {
            return response()->json(null);
        }

        return response()->json([
            'id'              => $gateway->id,
            'driver'          => $gateway->driver,
            'sender_id'       => $gateway->sender_id ?? '',
            'is_active'       => (bool) $gateway->is_active,
            'has_credentials' => !empty($gateway->api_token) || !empty($gateway->api_key),
        ]);
    }

    public function save(Request $request): JsonResponse
    {
        $data = $request->validate([
            'driver'     => 'required|string|max:60',
            'api_token'  => 'nullable|string|max:500',
            'sender_id'  => 'nullable|string|max:60',
            'api_key'    => 'nullable|string|max:255',
            'api_secret' => 'nullable|string|max:255',
            'is_active'  => 'boolean',
        ]);

        $updateData = [
            'seller_id' => $request->user()->id,
            'driver'    => $data['driver'],
            'sender_id' => $data['sender_id'] ?? null,
            'is_active' => isset($data['is_active']) ? (bool) $data['is_active'] : true,
        ];

        // Only overwrite secrets if user provided new values
        if (!empty($data['api_token'])) $updateData['api_token'] = $data['api_token'];
        if (!empty($data['api_key']))   $updateData['api_key']   = $data['api_key'];
        if (!empty($data['api_secret'])) $updateData['api_secret'] = $data['api_secret'];

        $gateway = SellerSmsGateway::updateOrCreate(
            ['seller_id' => $request->user()->id],
            $updateData
        );

        return response()->json([
            'message'         => 'SMS gateway saved.',
            'driver'          => $gateway->driver,
            'sender_id'       => $gateway->sender_id ?? '',
            'is_active'       => (bool) $gateway->is_active,
            'has_credentials' => !empty($gateway->api_token) || !empty($gateway->api_key),
        ]);
    }

    /**
     * Copy platform credentials to seller's gateway for testing.
     */
    public function usePlatform(Request $request): JsonResponse
    {
        $driver = config('cod.sms_driver', 'log');

        $credentials = match ($driver) {
            'fitsms'   => ['api_token' => config('cod.fitsms_api_token'), 'sender_id' => config('cod.fitsms_sender_id')],
            'vonage'   => ['api_key' => config('cod.vonage_api_key'), 'api_secret' => config('cod.vonage_api_secret'), 'sender_id' => config('cod.vonage_from')],
            'dialog'   => ['api_key' => config('cod.dialog_api_key'), 'sender_id' => config('cod.dialog_sender_id')],
            'textbelt' => ['api_token' => config('cod.textbelt_api_key')],
            default    => [],
        };

        $gateway = SellerSmsGateway::updateOrCreate(
            ['seller_id' => $request->user()->id],
            array_merge(['driver' => $driver, 'is_active' => true], $credentials)
        );

        return response()->json([
            'message'         => 'Platform credentials copied for testing.',
            'driver'          => $gateway->driver,
            'sender_id'       => $gateway->sender_id ?? '',
            'is_active'       => (bool) $gateway->is_active,
            'has_credentials' => !empty($gateway->api_token) || !empty($gateway->api_key),
        ]);
    }

    /**
     * Send a real test SMS to verify the gateway works.
     */
    public function test(Request $request): JsonResponse
    {
        $gateway = SellerSmsGateway::where('seller_id', $request->user()->id)
            ->where('is_active', true)
            ->first();

        if (!$gateway) {
            return response()->json(['message' => 'No active SMS gateway configured. Save your credentials first.'], 422);
        }

        if (empty($gateway->api_token) && empty($gateway->api_key)) {
            return response()->json(['message' => 'No credentials saved. Please save your API token/key first.'], 422);
        }

        // Use provided phone or fall back to seller's own mobile
        $mobile  = $request->input('phone') ?: $request->user()->mobile;
        $message = 'DeliverLK Test: Your SMS gateway is working correctly! Order status notifications will be sent to your customers via this gateway.';

        try {
            app(SmsService::class)->sendWithConfig($mobile, $message, $gateway->driver, [
                'api_token'  => $gateway->api_token,
                'sender_id'  => $gateway->sender_id,
                'api_key'    => $gateway->api_key,
                'api_secret' => $gateway->api_secret,
            ]);

            return response()->json(['message' => "Test SMS sent to {$mobile}. Check your phone!"]);
        } catch (\Throwable $e) {
            return response()->json(['message' => 'Test failed: ' . $e->getMessage()], 422);
        }
    }

    public function destroy(Request $request): JsonResponse
    {
        SellerSmsGateway::where('seller_id', $request->user()->id)->delete();
        return response()->json(['message' => 'SMS gateway removed.']);
    }
}
