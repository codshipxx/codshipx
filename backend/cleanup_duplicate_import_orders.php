<?php
/**
 * cleanup_duplicate_import_orders.php
 *
 * Conservative cleanup for repeated CSV-import duplicates.
 *
 * Rules:
 * - Group by strict fingerprint:
 *   seller_id + customer_phone + DATE(created_at) + cod_amount + customer_name + customer_address
 * - Keep exactly one row per group (best candidate)
 * - Soft-delete only rows that are very likely import duplicates:
 *   a) groups with count >= 3 (strong repeated-import signal), OR
 *   b) groups where some rows have waybill and some do not (keep waybill row, drop no-waybill rows)
 *
 * Usage:
 *   php cleanup_duplicate_import_orders.php --seller=1165406
 *   php cleanup_duplicate_import_orders.php --seller=1165406 --apply
 */

require __DIR__ . '/vendor/autoload.php';
$app = require_once __DIR__ . '/bootstrap/app.php';
$app->make(\Illuminate\Contracts\Console\Kernel::class)->bootstrap();

use App\Models\Order;
use Illuminate\Support\Facades\DB;

$options = getopt('', ['seller:', 'apply']);
if (!isset($options['seller'])) {
    echo "Usage: php cleanup_duplicate_import_orders.php --seller=SELLER_ID [--apply]\n";
    exit(1);
}

$sellerId = (int) $options['seller'];
$apply = array_key_exists('apply', $options);

$fingerprintGroups = Order::query()
    ->whereNull('deleted_at')
    ->where('seller_id', $sellerId)
    ->selectRaw("seller_id, customer_phone, DATE(created_at) AS cdate, ROUND(cod_amount,2) AS cod, TRIM(customer_name) AS cname, TRIM(customer_address) AS caddr, COUNT(*) AS cnt")
    ->groupBy('seller_id', 'customer_phone', DB::raw('DATE(created_at)'), DB::raw('ROUND(cod_amount,2)'), DB::raw('TRIM(customer_name)'), DB::raw('TRIM(customer_address)'))
    ->having('cnt', '>', 1)
    ->orderByDesc('cnt')
    ->get();

$deleteIds = [];
$groupsReviewed = 0;
$groupsActionable = 0;

foreach ($fingerprintGroups as $g) {
    $groupsReviewed++;

    $rows = Order::query()
        ->whereNull('deleted_at')
        ->where('seller_id', $g->seller_id)
        ->where('customer_phone', $g->customer_phone)
        ->whereDate('created_at', $g->cdate)
        ->whereRaw('ABS(cod_amount - ?) < 0.01', [$g->cod])
        ->whereRaw('TRIM(customer_name) = ?', [$g->cname])
        ->whereRaw('TRIM(customer_address) = ?', [$g->caddr])
        ->orderBy('id')
        ->get();

    if ($rows->count() <= 1) {
        continue;
    }

    $withWaybill = $rows->filter(function ($o) {
        $wb = trim((string) ($o->waybill_number ?: $o->courier_waybill_id));
        return $wb !== '';
    });

    $withoutWaybill = $rows->filter(function ($o) {
        $wb = trim((string) ($o->waybill_number ?: $o->courier_waybill_id));
        return $wb === '';
    });

    $isStrongRepeat = $rows->count() >= 3;
    $isMixedWaybill = $withWaybill->isNotEmpty() && $withoutWaybill->isNotEmpty();

    if (!$isStrongRepeat && !$isMixedWaybill) {
        continue;
    }

    $groupsActionable++;

    // Keep best row:
    // 1) has waybill
    // 2) has terminal status
    // 3) latest updated
    // 4) latest id
    $priority = ['delivered' => 5, 'returned' => 4, 'out_for_delivery' => 3, 'in_transit' => 2, 'dispatched' => 1, 'processing' => 1, 'pending' => 0, 'confirmed' => 0];

    $keep = $rows->sortByDesc(function ($o) use ($priority) {
        $hasWaybill = trim((string) ($o->waybill_number ?: $o->courier_waybill_id)) !== '' ? 1 : 0;
        $statusScore = $priority[$o->status] ?? 0;
        return sprintf('%d-%02d-%s-%09d', $hasWaybill, $statusScore, (string) $o->updated_at, (int) $o->id);
    })->first();

    foreach ($rows as $r) {
        if ((int) $r->id === (int) $keep->id) {
            continue;
        }

        // Extra guard: if both have waybill and they differ, skip deletion (might be legit separate orders)
        $keepWb = trim((string) ($keep->waybill_number ?: $keep->courier_waybill_id));
        $rowWb = trim((string) ($r->waybill_number ?: $r->courier_waybill_id));
        if ($keepWb !== '' && $rowWb !== '' && $keepWb !== $rowWb) {
            continue;
        }

        $deleteIds[] = (int) $r->id;
    }
}

$deleteIds = array_values(array_unique($deleteIds));

echo "=== CLEANUP DUPLICATE IMPORT ORDERS ===\n";
echo "Seller: {$sellerId}\n";
echo "Mode: " . ($apply ? 'APPLY (soft delete)' : 'DRY RUN') . "\n";
echo "Fingerprint groups reviewed: {$groupsReviewed}\n";
echo "Actionable duplicate groups: {$groupsActionable}\n";
echo "Orders selected for soft delete: " . count($deleteIds) . "\n";

if (!empty($deleteIds)) {
    $sample = Order::query()
        ->whereIn('id', array_slice($deleteIds, 0, 25))
        ->get(['id', 'order_number', 'status', 'waybill_number', 'courier_waybill_id', 'created_at'])
        ->toArray();

    echo "\nSample rows to delete (first 25):\n";
    foreach ($sample as $s) {
        echo " - id={$s['id']} order={$s['order_number']} status={$s['status']} wb=" . ($s['waybill_number'] ?: $s['courier_waybill_id'] ?: '-') . " created={$s['created_at']}\n";
    }
}

if ($apply && !empty($deleteIds)) {
    $affected = Order::query()->whereIn('id', $deleteIds)->delete(); // soft delete
    echo "\nSoft-deleted rows: {$affected}\n";
}

if (!$apply) {
    echo "\nNext: verify sample list, then run with --apply if it looks correct.\n";
}
