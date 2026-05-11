<?php
/**
 * Captain Ceylon (Pvt) Ltd — CSV Order Importer
 * Run: php import_captain_ceylon.php
 * Place this file in: /home/captainc/app.codshipx.com/
 */

require __DIR__ . '/vendor/autoload.php';

$app = require_once __DIR__ . '/bootstrap/app.php';
$app->make(\Illuminate\Contracts\Console\Kernel::class)->bootstrap();

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Carbon;
use App\Models\User;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Customer;

// ── Config ───────────────────────────────────────────────────────
$csvFile    = __DIR__ . '/Captain Ceylon (Pvt) Ltd.csv';
$sellerName = 'Captain Ceylon (Pvt) Ltd';

// ── Find or create the seller ────────────────────────────────────
$seller = User::where('business_name', 'like', '%Captain Ceylon%')
    ->orWhere('name', 'like', '%Captain Ceylon%')
    ->first();

if (!$seller) {
    echo "Seller 'Captain Ceylon' not found in users table.\n";
    echo "Available sellers:\n";
    User::where('role', 'seller')->get(['id', 'name', 'business_name', 'mobile'])->each(function($u) {
        echo "  ID:{$u->id} | {$u->name} | {$u->business_name} | {$u->mobile}\n";
    });
    echo "\nEnter seller ID to assign these orders to: ";
    $sellerId = (int) trim(fgets(STDIN));
    $seller = User::find($sellerId);
    if (!$seller) { echo "Invalid seller ID. Exiting.\n"; exit(1); }
}

echo "Using seller: [{$seller->id}] {$seller->name} / {$seller->business_name}\n";

// ── Status map ───────────────────────────────────────────────────
function mapStatus(string $raw): string {
    $raw = strtolower(trim($raw));
    if (str_contains($raw, 'delivered') && !str_contains($raw, 'failed')) return 'delivered';
    if (str_contains($raw, 'return'))    return 'returned';
    if (str_contains($raw, 'dispatch'))  return 'dispatched';
    if (str_contains($raw, 'failed'))    return 'failed';
    if (str_contains($raw, 'reschedule')) return 'in_transit';
    if (str_contains($raw, 'transit'))   return 'in_transit';
    return 'pending';
}

// ── District normalizer ──────────────────────────────────────────
function normalizeDistrict(string $d): string {
    $map = [
        'other' => 'Colombo', 'colombo' => 'Colombo', 'gampaha' => 'Gampaha',
        'kalutara' => 'Kalutara', 'kandy' => 'Kandy', 'matale' => 'Matale',
        'nuwara eliya' => 'Nuwara Eliya', 'galle' => 'Galle', 'matara' => 'Matara',
        'hambantota' => 'Hambantota', 'jaffna' => 'Jaffna', 'kilinochchi' => 'Kilinochchi',
        'mannar' => 'Mannar', 'mullaitivu' => 'Mullaitivu', 'vavuniya' => 'Vavuniya',
        'puttalam' => 'Puttalam', 'kurunegala' => 'Kurunegala', 'anuradhapura' => 'Anuradhapura',
        'polonnaruwa' => 'Polonnaruwa', 'badulla' => 'Badulla', 'monaragala' => 'Monaragala',
        'ratnapura' => 'Ratnapura', 'kegalle' => 'Kegalle', 'trincomalee' => 'Trincomalee',
        'batticaloa' => 'Batticaloa', 'ampara' => 'Ampara',
    ];
    $key = strtolower(trim($d));
    return $map[$key] ?? ucfirst($d);
}

// ── Parse item details from TOTAL_ORDERS column ──────────────────
function parseItems(string $raw): array {
    $items = [];
    // Format: "Date: ... | Item: ... | Qty: N | Total: N.NN || Date: ..."
    $segments = explode('||', $raw);
    foreach ($segments as $seg) {
        $seg = trim($seg);
        if (empty($seg)) continue;
        preg_match('/Item:\s*(.+?)\s*\|/', $seg, $itemMatch);
        preg_match('/Qty:\s*(\d+)/', $seg, $qtyMatch);
        preg_match('/Total:\s*([\d.]+)/', $seg, $totalMatch);
        $description = trim($itemMatch[1] ?? 'Product');
        $qty         = (int) ($qtyMatch[1] ?? 1);
        $total       = (float) ($totalMatch[1] ?? 0);
        $price       = $qty > 0 ? round($total / $qty, 2) : $total;
        $items[]     = compact('description', 'qty', 'price', 'total');
    }
    return $items ?: [['description' => 'Product', 'qty' => 1, 'price' => 0, 'total' => 0]];
}

// ── Phone normalizer ─────────────────────────────────────────────
function normalizePhone(string $phone): string {
    $phone = preg_replace('/\D/', '', $phone);
    if (strlen($phone) === 9) return '0' . $phone;
    if (str_starts_with($phone, '94') && strlen($phone) === 11) return '0' . substr($phone, 2);
    return $phone;
}

// ── Read CSV ─────────────────────────────────────────────────────
if (!file_exists($csvFile)) {
    echo "CSV file not found: $csvFile\n";
    exit(1);
}

$handle = fopen($csvFile, 'r');
$header = fgetcsv($handle); // skip header

$imported = 0;
$skipped  = 0;
$errors   = 0;
$duplicates = 0;
$year     = 2025;

echo "Starting import...\n";

while (($row = fgetcsv($handle)) !== false) {
    if (count($row) < 10) { $skipped++; continue; }

    [$storeId, $createdDate, $customerName, $address, $district, $city, $phone1, $phone2, $leadSource, $orderStatus, $itemsRaw] = array_pad($row, 11, '');

    $phone1 = normalizePhone(trim($phone1));
    $phone2 = normalizePhone(trim($phone2));
    if (empty($phone1) || strlen($phone1) < 9) { $skipped++; continue; }

    $status   = mapStatus($orderStatus);
    $district = normalizeDistrict($district);
    $items    = parseItems($itemsRaw);

    $codAmount = array_sum(array_column($items, 'total'));
    $qty       = array_sum(array_column($items, 'qty'));
    $productName = $items[0]['description'] ?? 'Product';

    $createdAtDate = null;
    try {
        $createdAtDate = Carbon::parse($createdDate)->toDateString();
    } catch (\Throwable $e) {
        $createdAtDate = null;
    }

    // Prevent duplicate imports when the same CSV (or overlap rows) is imported multiple times.
    if ($createdAtDate) {
        $alreadyExists = Order::query()
            ->where('seller_id', $seller->id)
            ->where('customer_phone', $phone1)
            ->whereDate('created_at', $createdAtDate)
            ->whereRaw('ABS(cod_amount - ?) < 0.01', [$codAmount])
            ->where('customer_name', trim($customerName))
            ->where('customer_address', trim($address))
            ->first();

        if ($alreadyExists) {
            $duplicates++;
            $skipped++;
            continue;
        }
    }

    try {
        DB::transaction(function () use (
            $seller, $createdDate, $customerName, $address, $district, $city,
            $phone1, $phone2, $leadSource, $status, $items, $codAmount, $qty, $productName
        ) {
            // Generate unique order number
            static $counter = null;
            if ($counter === null) {
                $counter = Order::whereYear('created_at', 2025)->count() + 1;
            }
            $orderNumber = 'COD-2025-' . str_pad($counter++, 6, '0', STR_PAD_LEFT);

            // Avoid duplicate order numbers
            while (Order::where('order_number', $orderNumber)->exists()) {
                $orderNumber = 'COD-2025-' . str_pad($counter++, 6, '0', STR_PAD_LEFT);
            }

            $order = Order::create([
                'order_number'      => $orderNumber,
                'seller_id'         => $seller->id,
                'customer_name'     => trim($customerName),
                'customer_phone'    => $phone1,
                'customer_phone_2'  => $phone2 ?: null,
                'customer_address'  => trim($address),
                'customer_city'     => trim($city),
                'customer_district' => $district,
                'product_name'      => $productName,
                'quantity'          => $qty,
                'cod_amount'        => $codAmount,
                'delivery_charge'   => 0,
                'return_charges'    => 0,
                'payment_type'      => 'cod',
                'lead_source'       => trim($leadSource) ?: null,
                'status'            => $status,
                'payment_status'    => $status === 'delivered' ? 'paid' : 'not_paid',
                'delivered_at'      => $status === 'delivered' ? $createdDate : null,
                'returned_at'       => $status === 'returned'  ? $createdDate : null,
                'created_at'        => $createdDate,
                'updated_at'        => $createdDate,
            ]);

            // Save order items
            foreach ($items as $item) {
                OrderItem::create([
                    'order_id'      => $order->id,
                    'description'   => $item['description'],
                    'quantity'      => $item['qty'],
                    'selling_price' => $item['price'],
                    'total'         => $item['total'],
                ]);
            }

            // Upsert customer record
            Customer::updateOrCreate(
                ['mobile' => $phone1],
                [
                    'name'    => trim($customerName),
                    'address' => trim($address),
                    'city'    => trim($city),
                    'district'=> $district,
                ]
            );
        });

        $imported++;
        if ($imported % 50 === 0) echo "  Imported: $imported\n";

    } catch (\Throwable $e) {
        $errors++;
        if ($errors <= 5) echo "  Error on row [{$customerName}]: " . $e->getMessage() . "\n";
    }
}

fclose($handle);

echo "\n✅ Import complete!\n";
echo "   Imported : $imported\n";
echo "   Duplicates skipped : $duplicates\n";
echo "   Skipped  : $skipped\n";
echo "   Errors   : $errors\n";

// Update customer stats
echo "\nUpdating customer stats...\n";
DB::statement("
    UPDATE customers c
    SET
        total_orders     = (SELECT COUNT(*) FROM orders WHERE customer_phone = c.mobile AND deleted_at IS NULL),
        delivered_orders = (SELECT COUNT(*) FROM orders WHERE customer_phone = c.mobile AND status = 'delivered' AND deleted_at IS NULL),
        returned_orders  = (SELECT COUNT(*) FROM orders WHERE customer_phone = c.mobile AND status = 'returned' AND deleted_at IS NULL)
    WHERE c.mobile IN (SELECT DISTINCT customer_phone FROM orders WHERE deleted_at IS NULL)
");
echo "Customer stats updated.\n";

// Recalculate seller score
echo "Recalculating seller score...\n";
app(\App\Services\SellerScoringService::class)->recalculate($seller);
echo "Done.\n";
