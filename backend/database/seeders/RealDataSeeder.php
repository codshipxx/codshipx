<?php

namespace Database\Seeders;

use App\Models\Badge;
use App\Models\Credit;
use App\Models\CreditTransaction;
use App\Models\Customer;
use App\Models\KycVerification;
use App\Models\Order;
use App\Models\SellerScore;
use App\Models\User;
use App\Models\VerifiedDirectory;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

class RealDataSeeder extends Seeder
{
    // ── Status mapping from CSV → DB enum ──────────────────────────────────
    private array $statusMap = [
        'Delivered'              => 'delivered',
        'Return'                 => 'returned',
        'Return Received'        => 'returned',
        'Dispatch to Deliver'    => 'dispatched',
        'Dispatch to Destination'=> 'dispatched',
        'Reschedule'             => 'in_transit',
        'Failed to Deliver'      => 'failed',
        'New'                    => 'pending',
        'Pending'                => 'pending',
    ];

    // ── District normalisation ──────────────────────────────────────────────
    private array $districtMap = [
        'other'        => 'Colombo',
        'colombo'      => 'Colombo',
        'gampaha'      => 'Gampaha',
        'kalutara'     => 'Kalutara',
        'kandy'        => 'Kandy',
        'matale'       => 'Matale',
        'nuwara eliya' => 'Nuwara Eliya',
        'galle'        => 'Galle',
        'matara'       => 'Matara',
        'hambantota'   => 'Hambantota',
        'jaffna'       => 'Jaffna',
        'kilinochchi'  => 'Kilinochchi',
        'mannar'       => 'Mannar',
        'mullaitivu'   => 'Mullaitivu',
        'vavuniya'     => 'Vavuniya',
        'puttalam'     => 'Puttalam',
        'kurunegala'   => 'Kurunegala',
        'anuradhapura' => 'Anuradhapura',
        'polonnaruwa'  => 'Polonnaruwa',
        'badulla'      => 'Badulla',
        'monaragala'   => 'Monaragala',
        'ratnapura'    => 'Ratnapura',
        'kegalle'      => 'Kegalle',
        'trincomalee'  => 'Trincomalee',
        'batticaloa'   => 'Batticaloa',
        'ampara'       => 'Ampara',
    ];

    public function run(): void
    {
        $this->command->info('🗑  Clearing existing non-admin data...');
        $this->clearData();

        $this->command->info('👤 Creating sellers...');
        [$captainCeylon, $powerLanka] = $this->createSellers();

        $this->command->info('📦 Seeding Captain Ceylon orders...');
        $captainFile = base_path('../backend/Captain Ceylon (Pvt) Ltd.csv');
        // Try alternate paths
        if (!file_exists($captainFile)) {
            $captainFile = base_path('Captain Ceylon (Pvt) Ltd.csv');
        }
        if (!file_exists($captainFile)) {
            $captainFile = storage_path('app/Captain Ceylon (Pvt) Ltd.csv');
        }

        $this->command->info('📦 Seeding Power Lanka orders...');
        $powerFile = base_path('../Order_details_updated (2).csv');
        if (!file_exists($powerFile)) {
            $powerFile = base_path('Order_details_updated (2).csv');
        }
        if (!file_exists($powerFile)) {
            $powerFile = storage_path('app/Order_details_updated (2).csv');
        }

        $captainCount = 0;
        $powerCount   = 0;

        if (file_exists($captainFile)) {
            $captainCount = $this->seedOrdersFromCaptainCeylonCsv($captainFile, $captainCeylon->id);
            $this->command->info("  ✓ Captain Ceylon: {$captainCount} orders");
        } else {
            $this->command->warn("  ⚠ Captain Ceylon CSV not found at: {$captainFile}");
        }

        if (file_exists($powerFile)) {
            $powerCount = $this->seedOrdersFromPowerLankaCsv($powerFile, $powerLanka->id);
            $this->command->info("  ✓ Power Lanka: {$powerCount} orders");
        } else {
            $this->command->warn("  ⚠ Power Lanka CSV not found at: {$powerFile}");
        }

        $this->command->info('📊 Calculating scores & badges...');
        $this->calculateScoresAndBadges($captainCeylon->id);
        $this->calculateScoresAndBadges($powerLanka->id);

        $this->command->info('🏪 Adding to verified directory...');
        $this->addToDirectory($captainCeylon->id, 'Captain Ceylon (Pvt) Ltd', 'Pest Control & Cleaning');
        $this->addToDirectory($powerLanka->id, 'Power Lanka', 'Pest Control & Cleaning Products');

        $this->command->info("✅ Done! Captain Ceylon: {$captainCount} orders | Power Lanka: {$powerCount} orders");
    }

    // ── Clear all non-admin data ────────────────────────────────────────────
    private function clearData(): void
    {
        DB::statement('SET FOREIGN_KEY_CHECKS=0');

        DB::table('order_status_logs')->truncate();
        DB::table('order_items')->truncate();
        DB::table('waybills')->truncate();
        DB::table('orders')->truncate();
        DB::table('customers')->truncate();
        DB::table('seller_scores')->truncate();
        DB::table('badges')->truncate();
        DB::table('verified_directory')->truncate();
        DB::table('kyc_verifications')->truncate();

        $adminIds = User::where('role', 'admin')->pluck('id');
        DB::table('credit_transactions')->whereNotIn('user_id', $adminIds)->delete();
        DB::table('credits')->whereNotIn('user_id', $adminIds)->delete();
        User::where('role', 'seller')->delete();

        // Force delete by mobile in case role check missed them
        DB::table('users')->whereIn('mobile', ['0777000242', '0777000281'])->delete();

        DB::statement('SET FOREIGN_KEY_CHECKS=1');
    }

    // ── Create the 2 real sellers ───────────────────────────────────────────
    private function createSellers(): array
    {
        $captainCeylon = User::firstOrCreate(
            ['mobile' => '0777000242'],
            [
                'name'               => 'Captain Ceylon Admin',
                'email'              => 'captainceylon@codshipx.com',
                'password'           => Hash::make('Seller@1234'),
                'role'               => 'seller',
                'status'             => 'active',
                'business_name'      => 'Captain Ceylon (Pvt) Ltd',
                'district'           => 'Colombo',
                'city'               => 'Colombo',
                'mobile_verified'    => true,
                'terms_accepted'     => true,
                'seller_approved_at' => now(),
                'free_credits'       => 0,
            ]
        );

        $powerLanka = User::firstOrCreate(
            ['mobile' => '0777000281'],
            [
                'name'               => 'Power Lanka Admin',
                'email'              => 'powerlanka@codshipx.com',
                'password'           => Hash::make('Seller@1234'),
                'role'               => 'seller',
                'status'             => 'active',
                'business_name'      => 'Power Lanka',
                'district'           => 'Colombo',
                'city'               => 'Colombo',
                'mobile_verified'    => true,
                'terms_accepted'     => true,
                'seller_approved_at' => now(),
                'free_credits'       => 0,
            ]
        );

        // Give each seller 500 credits
        foreach ([$captainCeylon, $powerLanka] as $seller) {
            Credit::create(['user_id' => $seller->id, 'balance' => 500]);
            CreditTransaction::create([
                'user_id'        => $seller->id,
                'amount'         => 500,
                'type'           => 'free_assign',
                'reference'      => 'SEED-INIT',
                'note'           => 'Initial credits from data seed',
                'balance_before' => 0,
                'balance_after'  => 500,
                'expires_at'     => now()->addDays(365),
                'remaining'      => 500,
            ]);

            // KYC approved
            KycVerification::create([
                'user_id'     => $seller->id,
                'id_type'     => 'nic',
                'id_number'   => 'SEED-' . $seller->id,
                'status'      => 'approved',
                'reviewed_at' => now(),
            ]);
        }

        return [$captainCeylon, $powerLanka];
    }

    // ── Parse Captain Ceylon CSV (simple format) ────────────────────────────
    private function seedOrdersFromCaptainCeylonCsv(string $path, int $sellerId): int
    {
        $handle = fopen($path, 'r');
        if (!$handle) return 0;

        $header = fgetcsv($handle); // skip header
        $count  = 0;
        $batch  = [];

        while (($row = fgetcsv($handle)) !== false) {
            if (count($row) < 11) continue;

            [
                $storeId, $createdDate, $customerName, $orderAddress,
                $districtName, $cityName, $phone1, $phone2,
                $leadSource, $orderStatus, $totalOrders
            ] = array_pad($row, 11, '');

            $status = $this->mapStatus($orderStatus);
            $phone  = $this->normalisePhone($phone1);
            if (!$phone) continue;

            $district = $this->normaliseDistrict($districtName);
            $city     = trim($cityName) ?: $district;

            // Extract product name and amount from TOTAL_ORDERS column
            [$productName, $codAmount, $qty] = $this->parseTotalOrdersColumn($totalOrders);

            $createdAt = $this->parseDate($createdDate);

            $batch[] = [
                'order_number'      => Order::generateOrderNumber(),
                'seller_id'         => $sellerId,
                'customer_name'     => trim($customerName) ?: 'Unknown',
                'customer_phone'    => $phone,
                'customer_alt_phone'=> $this->normalisePhone($phone2) ?: null,
                'customer_address'  => trim($orderAddress) ?: 'N/A',
                'customer_city'     => $city,
                'customer_district' => $district,
                'product_name'      => $productName,
                'quantity'          => $qty,
                'cod_amount'        => $codAmount,
                'delivery_charge'   => 0,
                'payment_type'      => 'cod',
                'status'            => $status,
                'lead_source'       => trim($leadSource) ?: null,
                'is_draft'          => false,
                'is_bulk'           => false,
                'is_fake'           => false,
                'dispatched_at'     => in_array($status, ['dispatched','in_transit','delivered','returned']) ? $createdAt : null,
                'delivered_at'      => $status === 'delivered' ? $createdAt : null,
                'returned_at'       => $status === 'returned'  ? $createdAt : null,
                'created_at'        => $createdAt,
                'updated_at'        => $createdAt,
            ];

            $this->upsertCustomer($phone, trim($customerName), trim($orderAddress), $city, $district, $status);

            if (count($batch) >= 200) {
                $this->insertBatch($batch);
                $count += count($batch);
                $batch = [];
            }
        }

        if (!empty($batch)) {
            $this->insertBatch($batch);
            $count += count($batch);
        }

        fclose($handle);
        return $count;
    }

    // ── Parse Power Lanka CSV (has ORDER_CODE, STORE_NAME, etc.) ───────────
    private function seedOrdersFromPowerLankaCsv(string $path, int $sellerId): int
    {
        $handle = fopen($path, 'r');
        if (!$handle) return 0;

        $header = fgetcsv($handle); // skip header
        $count  = 0;
        $batch  = [];
        $seen   = []; // deduplicate by ORDER_CODE

        while (($row = fgetcsv($handle)) !== false) {
            if (count($row) < 12) continue;

            [
                $orderCode, $companyId, $storeName, $createdDate,
                $customerName, $orderAddress, $districtName, $cityName,
                $phone1, $phone2, $leadSource, $orderStatus
            ] = array_pad($row, 12, '');

            // Skip duplicate order codes
            if (isset($seen[$orderCode])) continue;
            $seen[$orderCode] = true;

            $status = $this->mapStatus($orderStatus);
            $phone  = $this->normalisePhone($phone1);
            if (!$phone) continue;

            $district = $this->normaliseDistrict($districtName);
            $city     = trim($cityName) ?: $district;
            $createdAt = $this->parseDate($createdDate);

            $batch[] = [
                'order_number'      => Order::generateOrderNumber(),
                'seller_id'         => $sellerId,
                'customer_name'     => trim($customerName) ?: 'Unknown',
                'customer_phone'    => $phone,
                'customer_alt_phone'=> $this->normalisePhone($phone2) ?: null,
                'customer_address'  => trim($orderAddress) ?: 'N/A',
                'customer_city'     => $city,
                'customer_district' => $district,
                'product_name'      => 'Power Product',
                'quantity'          => 1,
                'cod_amount'        => 1590.00,
                'delivery_charge'   => 0,
                'payment_type'      => 'cod',
                'status'            => $status,
                'lead_source'       => trim($leadSource) ?: null,
                'is_draft'          => false,
                'is_bulk'           => false,
                'is_fake'           => false,
                'dispatched_at'     => in_array($status, ['dispatched','in_transit','delivered','returned']) ? $createdAt : null,
                'delivered_at'      => $status === 'delivered' ? $createdAt : null,
                'returned_at'       => $status === 'returned'  ? $createdAt : null,
                'created_at'        => $createdAt,
                'updated_at'        => $createdAt,
            ];

            $this->upsertCustomer($phone, trim($customerName), trim($orderAddress), $city, $district, $status);

            if (count($batch) >= 200) {
                $this->insertBatch($batch);
                $count += count($batch);
                $batch = [];
            }
        }

        if (!empty($batch)) {
            $this->insertBatch($batch);
            $count += count($batch);
        }

        fclose($handle);
        return $count;
    }

    // ── Insert batch with unique order numbers ──────────────────────────────
    private function insertBatch(array &$batch): void
    {
        // Ensure unique order numbers within batch
        $used = [];
        foreach ($batch as &$row) {
            while (isset($used[$row['order_number']])) {
                $row['order_number'] = Order::generateOrderNumber();
            }
            $used[$row['order_number']] = true;
        }
        unset($row);

        try {
            DB::table('orders')->insert($batch);
        } catch (\Throwable $e) {
            // Insert one by one on conflict
            foreach ($batch as $row) {
                try {
                    $row['order_number'] = Order::generateOrderNumber();
                    DB::table('orders')->insert($row);
                } catch (\Throwable) {}
            }
        }
    }

    // ── Upsert customer record ──────────────────────────────────────────────
    private function upsertCustomer(string $phone, string $name, string $address, string $city, string $district, string $status): void
    {
        $existing = DB::table('customers')->where('mobile', $phone)->first();

        if (!$existing) {
            DB::table('customers')->insert([
                'mobile'           => $phone,
                'name'             => $name ?: null,
                'address'          => $address ?: null,
                'city'             => $city,
                'district'         => $district,
                'total_orders'     => 1,
                'delivered_orders' => $status === 'delivered' ? 1 : 0,
                'returned_orders'  => $status === 'returned'  ? 1 : 0,
                'is_blacklisted'   => false,
                'mobile_verified'  => false,
                'created_at'       => now(),
                'updated_at'       => now(),
            ]);
        } else {
            DB::table('customers')->where('mobile', $phone)->update([
                'total_orders'     => $existing->total_orders + 1,
                'delivered_orders' => $existing->delivered_orders + ($status === 'delivered' ? 1 : 0),
                'returned_orders'  => $existing->returned_orders  + ($status === 'returned'  ? 1 : 0),
                'updated_at'       => now(),
            ]);
        }
    }

    // ── Calculate scores and assign badges ─────────────────────────────────
    private function calculateScoresAndBadges(int $sellerId): void
    {
        $total     = DB::table('orders')->where('seller_id', $sellerId)->count();
        $delivered = DB::table('orders')->where('seller_id', $sellerId)->where('status', 'delivered')->count();
        $returned  = DB::table('orders')->where('seller_id', $sellerId)->where('status', 'returned')->count();
        $failed    = DB::table('orders')->where('seller_id', $sellerId)->where('status', 'failed')->count();

        $deliveryRate = $total > 0 ? round(($delivered / $total) * 100, 2) : 0;
        $returnRate   = $total > 0 ? round(($returned  / $total) * 100, 2) : 0;

        // Score formula: delivery_rate * 0.7 - return_rate * 0.3
        $score = max(0, min(100, round($deliveryRate * 0.7 - $returnRate * 0.3 + 30, 2)));

        $rating = $score >= 70 ? 'good' : ($score >= 40 ? 'warning' : 'suspended');

        SellerScore::updateOrCreate(
            ['user_id' => $sellerId],
            [
                'total_orders'        => $total,
                'delivered_orders'    => $delivered,
                'returned_orders'     => $returned,
                'failed_orders'       => $failed,
                'fake_orders'         => 0,
                'delivery_rate'       => $deliveryRate,
                'return_rate'         => $returnRate,
                'score'               => $score,
                'rating'              => $rating,
                'last_calculated_at'  => now(),
            ]
        );

        // Badge assignment
        $level = 'verified';
        if ($score >= 90 && $total >= 500)       $level = 'elite';
        elseif ($score >= 80 && $total >= 200)   $level = 'top_seller';
        elseif ($score >= 70 && $total >= 50)    $level = 'trusted';

        Badge::updateOrCreate(
            ['user_id' => $sellerId],
            [
                'level'              => $level,
                'order_milestone'    => $total,
                'level_achieved_at'  => now(),
            ]
        );

        // Update user score fields for directory
        User::where('id', $sellerId)->update([
            'status' => 'active',
        ]);
    }

    // ── Add seller to verified directory ───────────────────────────────────
    private function addToDirectory(int $userId, string $displayName, string $category): void
    {
        VerifiedDirectory::updateOrCreate(
            ['user_id' => $userId],
            [
                'display_name' => $displayName,
                'category'     => $category,
                'is_visible'   => true,
                'sort_order'   => 0,
            ]
        );
    }

    // ── Helpers ─────────────────────────────────────────────────────────────
    private function mapStatus(string $raw): string
    {
        $raw = trim($raw);
        foreach ($this->statusMap as $key => $value) {
            if (stripos($raw, $key) !== false) return $value;
        }
        return 'pending';
    }

    private function normaliseDistrict(string $raw): string
    {
        $key = strtolower(trim($raw));
        return $this->districtMap[$key] ?? 'Colombo';
    }

    private function normalisePhone(string $raw): string
    {
        $digits = preg_replace('/\D/', '', trim($raw));
        if (strlen($digits) === 9) return '0' . $digits;
        if (strlen($digits) === 10 && str_starts_with($digits, '0')) return $digits;
        if (strlen($digits) === 11 && str_starts_with($digits, '94')) return '0' . substr($digits, 2);
        if (strlen($digits) === 12 && str_starts_with($digits, '094')) return '0' . substr($digits, 3);
        return '';
    }

    private function parseDate(string $raw): string
    {
        try {
            return \Carbon\Carbon::parse(trim($raw))->format('Y-m-d H:i:s');
        } catch (\Throwable) {
            return now()->format('Y-m-d H:i:s');
        }
    }

    private function parseTotalOrdersColumn(string $raw): array
    {
        // Format: "Date: 2025-12-08 | Item: Power Ultimate Fly Control Solution - 500ml | Qty: 1 | Total: 1590.00"
        $productName = 'Product';
        $codAmount   = 1590.00;
        $qty         = 1;

        if (preg_match('/Item:\s*([^|]+)/i', $raw, $m)) {
            $productName = trim($m[1]);
        }
        if (preg_match('/Qty:\s*(\d+)/i', $raw, $m)) {
            $qty = (int) $m[1];
        }
        if (preg_match('/Total:\s*([\d.]+)/i', $raw, $m)) {
            $codAmount = (float) $m[1];
        }

        return [$productName, $codAmount, $qty];
    }
}
