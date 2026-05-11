<?php

namespace App\Services;

use App\Models\Order;
use App\Models\SellerSmsGateway;
use App\Models\User;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class SmsService
{
    /**
     * Send via platform (admin) SMS gateway — used for OTP, auth, admin notifications.
     */
    public function sendPlatform(string $mobile, string $message): void
    {
        $driver = config('cod.sms_driver', 'log');
        $this->dispatch($mobile, $message, $driver, $this->platformConfig($driver));
    }

    /**
     * Send with explicit config — used for gateway testing.
     */
    public function sendWithConfig(string $mobile, string $message, string $driver, array $config): void
    {
        $this->dispatch($mobile, $message, $driver, $config);
    }

    /**
     * Send CX order status notification via seller's own SMS gateway.
     * Falls back silently if seller has no gateway configured.
     */
    public function sendSellerCxNotification(Order $order, string $message): void
    {
        $gateway = SellerSmsGateway::where('seller_id', $order->seller_id)
            ->where('is_active', true)
            ->first();

        if (!$gateway) {
            Log::info("Seller {$order->seller_id} has no SMS gateway — CX notification skipped for order {$order->order_number}");
            return;
        }

        $config = [
            'api_token'  => $gateway->api_token,
            'sender_id'  => $gateway->sender_id,
            'api_key'    => $gateway->api_key,
            'api_secret' => $gateway->api_secret,
        ];

        $this->dispatch($order->customer_phone, $message, $gateway->driver, $config);

        if ($order->customer_phone_2) {
            $this->dispatch($order->customer_phone_2, $message, $gateway->driver, $config);
        }
    }

    /**
     * Build CX notification message from sms_configs template.
     */
    public function buildCxMessage(Order $order, string $statusCode): ?string
    {
        $config = \DB::table('sms_configs')
            ->where('seller_id', $order->seller_id)
            ->where('status_code', $statusCode)
            ->where('status', 'Active')
            ->first();

        if (!$config) return null;

        $seller = $order->seller ?? User::find($order->seller_id);

        $phoneDigits = preg_replace('/\D+/', '', (string) ($order->customer_phone ?? ''));
        $phoneHint = $phoneDigits !== '' ? substr($phoneDigits, -6) : '';
        $invoiceUrl = rtrim((string) config('app.url'), '/')
            . '/api/public/invoice/' . rawurlencode((string) $order->order_number)
            . ($phoneHint !== '' ? ('?p=' . rawurlencode($phoneHint)) : '');

        return str_replace(
            ['@COMPANY_NAME', '@STORE_NAME', '@COMPANY_CONTACT', '@STORE_CONTACT',
             '@WAYBILL_ID', '@ORDER_NUMBER', '@CUSTOMER_NAME', '@CUSTOMER_PHONE_1',
             '@PAYMENT_TYPE', '@COD_AMOUNT', '@ORDER_ADDRESS', '@INVOICE_LINK'],
            [$seller?->business_name ?? $seller?->name ?? '',
             $seller?->business_name ?? '',
             $seller?->mobile ?? '',
             $seller?->mobile ?? '',
             $order->courier_waybill_id ?? $order->waybill_number ?? '',
             $order->order_number,
             $order->customer_name,
             $order->customer_phone,
             strtoupper($order->payment_type ?? 'COD'),
             $order->cod_amount,
             $order->customer_address,
             $invoiceUrl],
            $config->content
        );
    }

    // ── Private helpers ──────────────────────────────────────────

    private function platformConfig(string $driver): array
    {
        return match ($driver) {
            'fitsms'   => ['api_token' => config('cod.fitsms_api_token'), 'sender_id' => config('cod.fitsms_sender_id', 'CODSHIPX')],
            'vonage'   => ['api_key' => config('cod.vonage_api_key'), 'api_secret' => config('cod.vonage_api_secret'), 'sender_id' => config('cod.vonage_from', 'CODSHIPX')],
            'dialog'   => ['api_key' => config('cod.dialog_api_key'), 'sender_id' => config('cod.dialog_sender_id', 'CODSHIPX')],
            'textbelt' => ['api_token' => config('cod.textbelt_api_key')],
            default    => [],
        };
    }

    private function dispatch(string $mobile, string $message, string $driver, array $config): void
    {
        $driver = $this->normalizeDriver($driver);

        try {
            match ($driver) {
                'fitsms'   => $this->sendFitSms($mobile, $message, $config),
                'vonage'   => $this->sendVonage($mobile, $message, $config),
                'dialog'   => $this->sendDialog($mobile, $message, $config),
                'textbelt' => $this->sendTextbelt($mobile, $message, $config),
                default    => Log::info("SMS [{$driver}] to {$mobile}: {$message}"),
            };
        } catch (\Throwable $e) {
            Log::error("SMS send failed [{$driver}] to {$mobile}: " . $e->getMessage());
        }
    }

    private function sendFitSms(string $mobile, string $message, array $cfg): void
    {
        $token    = trim((string) ($cfg['api_token'] ?? ''));
        $senderId = trim((string) ($cfg['sender_id'] ?? config('cod.fitsms_sender_id', 'CODSHIPX')));

        if (!$token) throw new \RuntimeException('FitSMS api_token missing');

        $response = Http::withHeaders([
            'Authorization' => 'Bearer ' . $token,
            'Accept'        => 'application/json',
            'Content-Type'  => 'application/json',
        ])->post('https://app.fitsms.lk/api/v4/sms/send', [
            'recipient' => $this->normalizeSriLankan($mobile),
            'sender_id' => $senderId,
            'message'   => $message,
        ]);

        Log::info('FitSMS', ['status' => $response->status(), 'body' => $response->body()]);
    }

    private function sendVonage(string $mobile, string $message, array $cfg): void
    {
        Http::withBasicAuth($cfg['api_key'] ?? '', $cfg['api_secret'] ?? '')
            ->post('https://rest.nexmo.com/sms/json', [
                'from' => $cfg['sender_id'] ?? 'CODSHIPX',
                'to'   => $mobile,
                'text' => $message,
            ]);
    }

    private function sendDialog(string $mobile, string $message, array $cfg): void
    {
        Http::withHeaders(['Authorization' => 'Bearer ' . ($cfg['api_key'] ?? '')])
            ->post('https://sms.dialog.lk/api/send', [
                'to'      => $mobile,
                'from'    => $cfg['sender_id'] ?? 'CODSHIPX',
                'message' => $message,
            ]);
    }

    private function sendTextbelt(string $mobile, string $message, array $cfg): void
    {
        Http::post('https://textbelt.com/text', [
            'phone'   => $mobile,
            'message' => $message,
            'key'     => $cfg['api_token'] ?? 'textbelt',
        ]);
    }

    private function normalizeSriLankan(string $mobile): string
    {
        $n = preg_replace('/\D+/', '', $mobile);
        if (str_starts_with($n, '94') && strlen($n) === 11) return $n;
        if (str_starts_with($n, '0') && strlen($n) === 10) return '94' . substr($n, 1);
        // 9-digit number without leading 0 (e.g. 740620137 stored from form)
        if (strlen($n) === 9) return '94' . $n;
        return $n;
    }

    private function normalizeDriver(string $driver): string
    {
        $normalized = strtolower(trim($driver));
        $normalized = preg_replace('/[^a-z0-9]+/', '_', $normalized);
        $normalized = trim((string) $normalized, '_');

        return match ($normalized) {
            'fit_sms', 'fitsms', 'fit_sms_lk' => 'fitsms',
            'vonage', 'nexmo' => 'vonage',
            'dialog', 'dialog_lk' => 'dialog',
            'textbelt' => 'textbelt',
            default => $normalized !== '' ? $normalized : 'log',
        };
    }
}
