
<?php
require

 __DIR__ . '/vendor/autoload.php';
$app = require_once __DIR__ . '/bootstrap/app.php';
$app->make(\Illuminate\Contracts\Console\Kernel::class)->bootstrap();

use App\Models\Order;
use App\Models\OrderItem;

$total   = Order::whereDoesntHave('items')->where('product_name', '!=', '')->whereNotNull('product_name')->count();
$done    = 0;
$errors  = 0;

echo "Orders to backfill: {$total}\n";

Order::whereDoesntHave('items')
    ->where('product_name', '!=', '')
    ->whereNotNull('product_name')
    ->chunk(100, function ($orders) use (&$done, &$errors) {
        foreach ($orders as $o) {
            try {
                OrderItem::create([
                    'order_id'      => $o->id,
                    'description'   => $o->product_name,
                    'quantity'      => $o->quantity ?? 1,
                    'selling_price' => $o->cod_amount ?? 0,
                    'total'         => $o->cod_amount ?? 0,
                ]);
                $done++;
            } catch (\Throwable $e) {
                $errors++;
            }
        }
        echo "  Done: {$done} / errors: {$errors}\n";
    });

echo "\n✅ Backfill complete! Created: {$done} | Errors: {$errors}\n";
