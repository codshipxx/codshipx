<?php
/**
 * fix_cx_manual.php
 * Manually update customer details for orders with wrong data.
 * Run: php fix_cx_manual.php
 */
require __DIR__ . '/vendor/autoload.php';
$app = require_once __DIR__ . '/bootstrap/app.php';
$app->make(\Illuminate\Contracts\Console\Kernel::class)->bootstrap();

use App\Models\Order;
use App\Models\OrderStatusLog;

// The 8 dispatched orders with wrong customer data
// Fill in the correct details from your Fardar dashboard for each waybill
$corrections = [
    'API3584211' => [
        'customer_name'    => '',  // Fill from Fardar dashboard
        'customer_phone'   => '',
        'customer_address' => '',
        'customer_city'    => '',
        'customer_district'=> '',
        'cod_amount'       => null, // Set if different, or leave null to keep existing
    ],
    'API3584202' => [
        'customer_name'    => '',
        'customer_phone'   => '',
        'customer_address' => '',
        'customer_city'    => '',
        'customer_district'=> '',
        'cod_amount'       => null,
    ],
    'API3584199' => [
        'customer_name'    => '',
        'customer_phone'   => '',
        'customer_address' => '',
        'customer_city'    => '',
        'customer_district'=> '',
        'cod_amount'       => null,
    ],
    'API3585938' => [
        'customer_name'    => '',
        'customer_phone'   => '',
        'customer_address' => '',
        'customer_city'    => '',
        'customer_district'=> '',
        'cod_amount'       => null,
    ],
    'API3585930' => [
        'customer_name'    => '',
        'customer_phone'   => '',
        'customer_address' => '',
        'customer_city'    => '',
        'customer_district'=> '',
        'cod_amount'       => null,
    ],
    'API3585925' => [
        'customer_name'    => '',
        'customer_phone'   => '',
        'customer_address' => '',
        'customer_city'    => '',
        'customer_district'=> '',
        'cod_amount'       => null,
    ],
    'API3602368' => [
        'customer_name'    => '',
        'customer_phone'   => '',
        'customer_address' => '',
        'customer_city'    => '',
        'customer_district'=> '',
        'cod_amount'       => null,
    ],
    'API3602354' => [
        'customer_name'    => '',
        'customer_phone'   => '',
        'customer_address' => '',
        'customer_city'    => '',
        'customer_district'=> '',
        'cod_amount'       => null,
    ],
];

echo "=== CURRENT DATA (before fix) ===\n";
foreach (array_keys($corrections) as $waybill) {
    $o = Order::where('waybill_number', $waybill)->first();
    if ($o) {
        echo "{$o->order_number} | {$waybill} | cx={$o->customer_name} | phone={$o->customer_phone} | {$o->customer_address} | {$o->customer_city} | cod={$o->cod_amount}\n";
    }
}

echo "\n=== APPLYING CORRECTIONS ===\n";
$fixed = 0;
foreach ($corrections as $waybill => $data) {
    $order = Order::where('waybill_number', $waybill)->first();
    if (!$order) {
        echo "{$waybill} -> NOT FOUND, skipping\n";
        continue;
    }

    // Only update fields that are filled in
    $updates = array_filter($data, fn($v) => $v !== '' && $v !== null);
    if (empty($updates)) {
        echo "{$order->order_number} | {$waybill} -> SKIPPED (no data filled in)\n";
        continue;
    }

    $order->update($updates);
    OrderStatusLog::create([
        'order_id'    => $order->id,
        'from_status' => $order->status,
        'to_status'   => $order->status,
        'note'        => 'Customer data manually corrected from Fardar dashboard',
        'changed_by'  => null,
        'source'      => 'courier_poll',
    ]);

    echo "{$order->order_number} | {$waybill} -> FIXED: cx=" . ($updates['customer_name'] ?? '(unchanged)') . "\n";
    $fixed++;
}

echo "\nFixed: {$fixed} orders\n";
