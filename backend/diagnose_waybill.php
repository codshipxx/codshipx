<?php
/**
 * Diagnostic script for missing waybill recovery.
 * Safe to run on production - read-only after initial setup.
 * 
 * Usage: php diagnose_waybill.php API3651454
 */

// Load Laravel
require __DIR__ . '/vendor/autoload.php';
$app = require_once __DIR__ . '/bootstrap/app.php';
$app->make('Illuminate\Contracts\Console\Kernel')->bootstrap();

use App\Models\Order;
use App\Models\Waybill;
use App\Models\CourierWebhookEvent;
use App\Models\SellerCourierAccount;
use Illuminate\Support\Facades\Http;

$waybillNumber = trim($argv[1] ?? '');
if (!$waybillNumber) {
    echo "Usage: php diagnose_waybill.php WAYBILL_NUMBER\n";
    exit(1);
}

echo "=== DIAGNOSTIC FOR WAYBILL: {$waybillNumber} ===\n\n";

// 1. Check if order exists by waybill
echo "1. Checking orders table...\n";
$order = Order::where('waybill_number', $waybillNumber)
    ->orWhere('courier_waybill_id', $waybillNumber)
    ->first(['id', 'order_number', 'seller_id', 'status', 'waybill_number', 'courier_waybill_id', 'created_at']);

if ($order) {
    echo "   ✓ Found order: #{$order->order_number} (id={$order->id}, seller_id={$order->seller_id})\n";
    echo "     Status: {$order->status}, Created: {$order->created_at}\n";
} else {
    echo "   ✗ No order found by waybill_number or courier_waybill_id\n";
}

// 2. Check if waybill exists
echo "\n2. Checking waybills table...\n";
$waybill = Waybill::where('waybill_number', $waybillNumber)->first(['id', 'order_id', 'waybill_number', 'generated_at']);
if ($waybill) {
    echo "   ✓ Found waybill: order_id={$waybill->order_id}, Generated: {$waybill->generated_at}\n";
} else {
    echo "   ✗ No waybill record found\n";
}

// 3. Check webhook event
echo "\n3. Checking courier_webhook_events table...\n";
$event = CourierWebhookEvent::where('waybill_number', $waybillNumber)
    ->orderByDesc('id')
    ->first(['id', 'order_id', 'decision', 'raw_status', 'received_at', 'payload', 'note']);

if ($event) {
    echo "   ✓ Found webhook event: decision={$event->decision}, status={$event->raw_status}\n";
    echo "     Received: {$event->received_at}, Note: {$event->note}\n";
    if ($event->payload && is_array($event->payload)) {
        echo "     Payload keys: " . implode(', ', array_keys($event->payload)) . "\n";
    }
} else {
    echo "   ✗ No webhook event found\n";
}

// 4. Query Fardar API for this waybill
echo "\n4. Querying Fardar API...\n";
$accounts = SellerCourierAccount::where('is_active', true)
    ->where(function ($q) {
        $q->whereRaw('LOWER(courier_name) = ?', ['fardar'])
            ->orWhereRaw('LOWER(courier_name) LIKE ?', ['%fardar%']);
    })
    ->get(['id', 'user_id', 'courier_name', 'client_id', 'api_key']);

if ($accounts->isEmpty()) {
    echo "   ✗ No active Fardar accounts found\n";
} else {
    echo "   Found " . $accounts->count() . " Fardar account(s)\n";
    
    foreach ($accounts as $account) {
        echo "\n   Trying seller_id={$account->user_id}...\n";
        
        // Try existing_waybill_api_v1
        try {
            $response = Http::asForm()->timeout(15)->post(
                'https://www.fdedomestic.com/api/parcel/existing_waybill_api_v1.php',
                [
                    'client_id' => trim((string) $account->client_id),
                    'api_key' => trim((string) $account->api_key),
                    'waybill_id' => trim($waybillNumber),
                ]
            );
            $body = $response->json();
            echo "   ✓ existing_waybill_api_v1 response:\n";
            echo "     Keys: " . implode(', ', array_keys($body)) . "\n";
            echo "     Full: " . json_encode($body, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES) . "\n";
        } catch (\Throwable $e) {
            echo "   ✗ existing_waybill_api_v1 failed: " . $e->getMessage() . "\n";
        }
        
        // Try track_api_v1
        try {
            $response = Http::asForm()->timeout(15)->post(
                'https://www.fdedomestic.com/api/parcel/track_api_v1.php',
                [
                    'client_id' => trim((string) $account->client_id),
                    'api_key' => trim((string) $account->api_key),
                    'waybill_id' => trim($waybillNumber),
                ]
            );
            $body = $response->json();
            echo "   ✓ track_api_v1 response:\n";
            echo "     Keys: " . implode(', ', array_keys($body)) . "\n";
            echo "     Full: " . json_encode($body, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES) . "\n";
        } catch (\Throwable $e) {
            echo "   ✗ track_api_v1 failed: " . $e->getMessage() . "\n";
        }
    }
}

// 5. Check seller merge timeline
echo "\n5. Checking seller accounts...\n";
$sellers = SellerCourierAccount::whereIn('user_id', [300015, 1165406])->get(['user_id', 'courier_name', 'is_active', 'created_at']);
foreach ($sellers as $s) {
    echo "   Seller {$s->user_id}: {$s->courier_name}, active={$s->is_active}, created={$s->created_at}\n";
}

echo "\n=== END DIAGNOSTIC ===\n";
