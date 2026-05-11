<?php
/**
 * fix_reused_waybills.php
 * Fetches real customer data from Fardar API for orders where waybill was reused.
 * Run: php fix_reused_waybills.php
 */
require __DIR__ . '/vendor/autoload.php';
$app = require_once __DIR__ . '/bootstrap/app.php';
$app->make(\Illuminate\Contracts\Console\Kernel::class)->bootstrap();

use App\Models\Order;
use App\Models\OrderStatusLog;
use App\Models\SellerCourierAccount;
use Illuminate\Support\Facades\Http;

$account = SellerCourierAccount::where('user_id', 1165406)->where('is_active', true)->first();
if (!$account) {
    echo "ERROR: No active courier account for seller 1165406\n";
    exit(1);
}

// Orders created before 2026 but with API36xxxx waybills (reused in Apr/May 2026)
$orders = Order::where('seller_id', 1165406)
    ->whereNotNull('waybill_number')
    ->where('waybill_number', 'like', 'API3%')
    ->where('created_at', '<', '2026-01-01')
    ->whereNotNull('dispatched_at')
    ->where('dispatched_at', '>=', '2026-04-01') // dispatched in 2026 = reused waybill
    ->get();

echo "Orders to fix: {$orders->count()}\n\n";

$fixed = 0;
$skipped = 0;
$errors = 0;

foreach ($orders as $order) {
    echo "Processing {$order->order_number} waybill={$order->waybill_number} ... ";

    try {
        // Try track API first (returns more data than existing_waybill API)
        $body = [];
        foreach ([
            'https://www.fdedomestic.com/api/parcel/track_api_v1.php',
            'https://www.fdedomestic.com/api/parcel/existing_waybill_api_v1.php',
        ] as $endpoint) {
            $resp = Http::asForm()->timeout(15)->post($endpoint, [
                'client_id'  => trim((string) $account->client_id),
                'api_key'    => trim((string) $account->api_key),
                'waybill_id' => trim($order->waybill_number),
            ]);
            $decoded = $resp->json();
            if (is_array($decoded) && !empty($decoded)) {
                // Merge both responses to maximise field coverage
                $body = array_merge($body, $decoded);
                // Flatten nested keys too
                foreach (['data','result','response','payload'] as $k) {
                    if (isset($decoded[$k]) && is_array($decoded[$k])) {
                        $body = array_merge($body, $decoded[$k]);
                    }
                }
            }
        }

        if (empty($body)) {
            echo "SKIP (invalid response)\n";
            $skipped++;
            continue;
        }

        // Also check stored webhook event payloads for this waybill
        $webhookPayload = \App\Models\CourierWebhookEvent::where('waybill_number', $order->waybill_number)
            ->whereNotNull('payload')
            ->orderByDesc('created_at')
            ->value('payload');
        if (is_array($webhookPayload)) {
            $body = array_merge($webhookPayload, $body); // DB webhook data as base, API data overrides
        }

        // Extract recipient info from Fardar response
        $name    = $body['recipient_name']    ?? $body['customer_name']    ?? $body['consignee_name']    ?? null;
        $phone   = $body['recipient_contact_number_1'] ?? $body['customer_phone'] ?? $body['phone_1'] ?? $body['mobile'] ?? null;
        $phone2  = $body['recipient_contact_number_2'] ?? $body['customer_phone_2'] ?? $body['phone_2'] ?? null;
        $address = $body['recipient_address'] ?? $body['customer_address'] ?? $body['address'] ?? null;
        $city    = $body['recipient_city']    ?? $body['city']             ?? $body['delivery_city']    ?? null;
        $amount  = $body['parcel_amount']     ?? $body['cod_amount']       ?? $body['amount']           ?? null;

        // Also check nested data/result keys
        foreach (['data', 'result', 'response', 'payload'] as $key) {
            if (isset($body[$key]) && is_array($body[$key])) {
                $sub = $body[$key];
                $name    = $name    ?? $sub['recipient_name']    ?? $sub['customer_name']    ?? null;
                $phone   = $phone   ?? $sub['recipient_contact_number_1'] ?? $sub['customer_phone'] ?? $sub['phone_1'] ?? null;
                $phone2  = $phone2  ?? $sub['recipient_contact_number_2'] ?? $sub['phone_2'] ?? null;
                $address = $address ?? $sub['recipient_address'] ?? $sub['customer_address'] ?? null;
                $city    = $city    ?? $sub['recipient_city']    ?? $sub['city']             ?? null;
                $amount  = $amount  ?? $sub['parcel_amount']     ?? $sub['cod_amount']       ?? null;
            }
        }

        if (!$name && !$phone) {
            echo "SKIP (no recipient data in response: " . json_encode(array_keys($body)) . ")\n";
            $skipped++;
            continue;
        }

        $updates = [];
        if ($name)    $updates['customer_name']    = trim($name);
        if ($phone)   $updates['customer_phone']   = trim(preg_replace('/\D/', '', $phone));
        if ($phone2)  $updates['customer_alt_phone'] = trim(preg_replace('/\D/', '', $phone2));
        if ($address) $updates['customer_address'] = trim($address);
        if ($city)    $updates['customer_city']    = trim($city);
        if ($amount && is_numeric(preg_replace('/[^0-9.]/', '', $amount))) {
            $updates['cod_amount'] = (float) preg_replace('/[^0-9.]/', '', $amount);
        }

        $order->update($updates);

        OrderStatusLog::create([
            'order_id'    => $order->id,
            'from_status' => $order->status,
            'to_status'   => $order->status,
            'note'        => 'Customer data corrected from Fardar API (reused waybill fix)',
            'changed_by'  => null,
            'source'      => 'courier_poll',
        ]);

        echo "FIXED -> cx=" . ($updates['customer_name'] ?? '?') . " phone=" . ($updates['customer_phone'] ?? '?') . "\n";
        $fixed++;

        // Rate limit - avoid hammering Fardar API
        usleep(300000); // 0.3s between requests

    } catch (\Throwable $e) {
        echo "ERROR: " . $e->getMessage() . "\n";
        $errors++;
    }
}

echo "\n=== DONE ===\n";
echo "Fixed:   $fixed\n";
echo "Skipped: $skipped\n";
echo "Errors:  $errors\n";
