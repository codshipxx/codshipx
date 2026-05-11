<?php
/**
 * audit_duplicate_orders.php
 *
 * Purpose:
 * 1) Show exact duplicate waybill references (safe signal; Fardar waybill should be unique)
 * 2) Show likely duplicate rows from repeated CSV imports
 *
 * Usage:
 *   php audit_duplicate_orders.php
 *   php audit_duplicate_orders.php --seller=1165406
 */

require __DIR__ . '/vendor/autoload.php';
$app = require_once __DIR__ . '/bootstrap/app.php';
$app->make(\Illuminate\Contracts\Console\Kernel::class)->bootstrap();

use App\Models\Order;
use Illuminate\Support\Facades\DB;

$options = getopt('', ['seller::']);
$sellerId = isset($options['seller']) ? (int) $options['seller'] : null;

$base = Order::query()->whereNull('deleted_at');
if ($sellerId) {
    $base->where('seller_id', $sellerId);
}

// 1) Exact duplicate references by waybill/courier waybill
$referenceGroups = (clone $base)
    ->selectRaw("seller_id, TRIM(COALESCE(NULLIF(waybill_number, ''), NULLIF(courier_waybill_id, ''))) AS ref, COUNT(*) AS cnt")
    ->whereRaw("TRIM(COALESCE(NULLIF(waybill_number, ''), NULLIF(courier_waybill_id, ''))) <> ''")
    ->groupBy('seller_id', DB::raw("TRIM(COALESCE(NULLIF(waybill_number, ''), NULLIF(courier_waybill_id, '')))"))
    ->having('cnt', '>', 1)
    ->orderByDesc('cnt')
    ->get();

// 2) Likely duplicate imports (no waybill required) using strict fingerprint
$fingerprintGroups = (clone $base)
    ->selectRaw("seller_id, customer_phone, DATE(created_at) AS cdate, ROUND(cod_amount,2) AS cod, TRIM(customer_name) AS cname, TRIM(customer_address) AS caddr, COUNT(*) AS cnt")
    ->groupBy('seller_id', 'customer_phone', DB::raw('DATE(created_at)'), DB::raw('ROUND(cod_amount,2)'), DB::raw('TRIM(customer_name)'), DB::raw('TRIM(customer_address)'))
    ->having('cnt', '>', 1)
    ->orderByDesc('cnt')
    ->limit(300)
    ->get();

echo "=== DUPLICATE AUDIT ===\n";
if ($sellerId) {
    echo "Seller filter: {$sellerId}\n";
}

echo "\n[1] Duplicate waybill/courier references (high confidence): " . $referenceGroups->count() . " groups\n";
$highCount = 0;
foreach ($referenceGroups as $g) {
    $highCount += (int) $g->cnt;
    echo " - seller={$g->seller_id} ref={$g->ref} count={$g->cnt}\n";

    $rows = Order::query()
        ->whereNull('deleted_at')
        ->where('seller_id', $g->seller_id)
        ->where(function ($q) use ($g) {
            $q->where('waybill_number', $g->ref)
              ->orWhere('courier_waybill_id', $g->ref);
        })
        ->orderBy('id')
        ->get(['id', 'order_number', 'status', 'waybill_number', 'courier_waybill_id', 'created_at', 'updated_at']);

    foreach ($rows as $r) {
        echo "    id={$r->id} order={$r->order_number} status={$r->status} wb={$r->waybill_number} cwb={$r->courier_waybill_id} created={$r->created_at}\n";
    }
}

echo "\n[2] Likely duplicate import fingerprints (strict key): " . $fingerprintGroups->count() . " groups\n";
$likelyCount = 0;
foreach ($fingerprintGroups as $g) {
    $likelyCount += (int) $g->cnt;
    echo " - seller={$g->seller_id} phone={$g->customer_phone} date={$g->cdate} cod={$g->cod} name={$g->cname} count={$g->cnt}\n";
}

echo "\nSummary:\n";
echo "  High-confidence duplicate rows found: {$highCount}\n";
echo "  Likely duplicate rows found: {$likelyCount}\n";

echo "\nNext step: run with seller filter first for your account, then clean only confirmed groups.\n";
