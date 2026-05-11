<?php
/**
 * sync_from_fardar_csv.php
 * Updates customer data and statuses from Fardar CSV export.
 * Only processes orders from April 27, 2026 onwards.
 * Run: php sync_from_fardar_csv.php
 */
require __DIR__ . '/vendor/autoload.php';
$app = require_once __DIR__ . '/bootstrap/app.php';
$app->make(\Illuminate\Contracts\Console\Kernel::class)->bootstrap();

use App\Models\Order;
use App\Models\OrderStatusLog;
use Illuminate\Support\Facades\DB;

$csvFile = __DIR__ . '/new_data/2026-05-05 12_44_16client12147.csv';

if (!file_exists($csvFile)) {
    echo "ERROR: CSV file not found: $csvFile\n";
    exit(1);
}

// Status mapping from Fardar to your platform
$statusMap = [
    'processing'      => 'processing',
    'dispatched'      => 'dispatched',
    'transfer'        => 'in_transit',
    'delivered'       => 'delivered',
    'return'          => 'returned',
    'return transfer' => 'returned',
    'rearrange'       => null, // extended only
    'reschedule'      => null, // extended only
    'date changed'    => null, // extended only
    'removed'         => 'cancelled',
];

$extendedMap = [
    'return transfer' => 'return_received',
    'rearrange'       => 'rearranged',
    'reschedule'      => 'rescheduled',
    'date changed'    => 'date_changed',
];

$statusPriority = [
    'pending'          => 0,
    'confirmed'        => 1,
    'processing'       => 2,
    'dispatched'       => 3,
    'in_transit'       => 4,
    'out_for_delivery' => 5,
    'delivered'        => 6,
    'returned'         => 7,
    'cancelled'        => 7,
];

$cutoffDate = '2026-04-27';

$handle = fopen($csvFile, 'r');
$headers = fgetcsv($handle);

// Normalize headers
$headers = array_map(fn($h) => strtolower(trim(str_replace(['"', ' '], ['', '_'], $h))), $headers);

$stats = ['processed' => 0, 'updated_cx' => 0, 'updated_status' => 0, 'skipped' => 0, 'not_found' => 0];

echo "Processing CSV...\n\n";

while (($row = fgetcsv($handle)) !== false) {
    if (count($row) < count($headers)) continue;

    $data = array_combine($headers, $row);

    $waybillId    = trim($data['waybill_id'] ?? '');
    $orderDate    = trim(trim($data['order_date'] ?? ''), ' ');
    $deliveryStatus = strtolower(trim($data['delivery_status'] ?? ''));
    $lastScanDate = trim(trim($data['last_scan_date'] ?? ''), ' ');
    $recipientName = trim($data['recipient_name'] ?? '');
    $phone1       = trim(preg_replace('/\D/', '', $data['recipient_contact_number_1'] ?? ''));
    $phone2       = trim(preg_replace('/\D/', '', $data['recipient_contact_number_2'] ?? ''));
    $address      = trim($data['recipient_address'] ?? '');
    $city         = trim($data['recipient_city'] ?? '');
    $amount       = trim(str_replace(['"', ','], '', $data['amount'] ?? ''));
    $orderId      = trim($data['order_id'] ?? '');

    // Only process orders from April 27, 2026 onwards
    $orderDateClean = trim($orderDate);
    try {
        $parsedDate = new DateTime($orderDateClean);
        if ($parsedDate < new DateTime($cutoffDate)) {
            $stats['skipped']++;
            continue;
        }
    } catch (Exception $e) {
        $stats['skipped']++;
        continue;
    }

    if (!$waybillId) {
        $stats['skipped']++;
        continue;
    }

    $stats['processed']++;

    // Find order by waybill number
    $order = Order::where('waybill_number', $waybillId)
        ->orWhere('courier_waybill_id', $waybillId)
        ->first();

    // Also try by order_id from CSV (Fardar's ORDER ID field)
    if (!$order && $orderId) {
        $order = Order::where('order_number', $orderId)->first();
        if (!$order && is_numeric($orderId)) {
            // Try numeric order IDs stored as order_number
            $order = Order::where('order_number', $orderId)
                ->orWhere('id', (int)$orderId)
                ->first();
        }
    }

    if (!$order) {
        echo "NOT FOUND: waybill=$waybillId order_id=$orderId\n";
        $stats['not_found']++;
        continue;
    }

    $updates = [];
    $changed = [];

    // --- Update customer data if different ---
    if ($recipientName && $order->customer_name !== $recipientName) {
        $updates['customer_name'] = $recipientName;
        $changed[] = "name: [{$order->customer_name}] -> [$recipientName]";
    }

    if ($phone1 && $order->customer_phone !== $phone1) {
        $updates['customer_phone'] = $phone1;
        $changed[] = "phone: [{$order->customer_phone}] -> [$phone1]";
    }

    if ($phone2 && $phone2 !== '0' && $order->customer_alt_phone !== $phone2) {
        $updates['customer_alt_phone'] = $phone2;
    }

    if ($address && $order->customer_address !== $address) {
        $updates['customer_address'] = $address;
        $changed[] = "address updated";
    }

    if ($city && $order->customer_city !== $city) {
        $updates['customer_city'] = $city;
    }

    if ($amount && is_numeric($amount) && (float)$amount > 0) {
        $csvAmount = round((float)$amount, 2);
        if (abs((float)$order->cod_amount - $csvAmount) > 0.01) {
            $updates['cod_amount'] = $csvAmount;
            $changed[] = "cod: [{$order->cod_amount}] -> [$csvAmount]";
        }
    }

    // --- Update status ---
    $newStatus = $statusMap[$deliveryStatus] ?? null;
    $newExtended = $extendedMap[$deliveryStatus] ?? null;

    if ($newStatus) {
        $currentPriority = $statusPriority[$order->status] ?? 0;
        $newPriority = $statusPriority[$newStatus] ?? 0;

        if ($newPriority > $currentPriority) {
            $updates['status'] = $newStatus;
            $changed[] = "status: [{$order->status}] -> [$newStatus]";

            // Set timestamps
            $eventAt = null;
            if ($lastScanDate) {
                try { $eventAt = new DateTime(trim($lastScanDate)); } catch (Exception $e) {}
            }
            $eventAt = $eventAt ?? new DateTime();

            if ($newStatus === 'dispatched' && !$order->dispatched_at) {
                $updates['dispatched_at'] = $eventAt->format('Y-m-d H:i:s');
            }
            if ($newStatus === 'delivered' && !$order->delivered_at) {
                $updates['delivered_at'] = $eventAt->format('Y-m-d H:i:s');
            }
            if ($newStatus === 'returned' && !$order->returned_at) {
                $updates['returned_at'] = $eventAt->format('Y-m-d H:i:s');
            }
        }
    }

    if ($newExtended && $order->order_status_extended !== $newExtended) {
        $updates['order_status_extended'] = $newExtended;
        $changed[] = "extended: [$newExtended]";
    }

    if (empty($updates)) {
        continue;
    }

    // Apply updates
    $order->update($updates);

    if (isset($updates['customer_name']) || isset($updates['customer_phone']) || isset($updates['customer_address'])) {
        $stats['updated_cx']++;
    }
    if (isset($updates['status'])) {
        $stats['updated_status']++;
        OrderStatusLog::create([
            'order_id'    => $order->id,
            'from_status' => $order->getOriginal('status') ?? $order->status,
            'to_status'   => $updates['status'],
            'note'        => 'Status synced from Fardar CSV export',
            'changed_by'  => null,
            'source'      => 'courier_poll',
        ]);
    }

    echo "UPDATED {$order->order_number} (waybill=$waybillId): " . implode(', ', $changed) . "\n";
}

fclose($handle);

echo "\n=== DONE ===\n";
echo "Processed: {$stats['processed']}\n";
echo "Customer data updated: {$stats['updated_cx']}\n";
echo "Status updated: {$stats['updated_status']}\n";
echo "Not found in DB: {$stats['not_found']}\n";
echo "Skipped (before Apr 27): {$stats['skipped']}\n";
