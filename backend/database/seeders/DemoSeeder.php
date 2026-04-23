<?php

namespace Database\Seeders;

use App\Models\Badge;
use App\Models\Credit;
use App\Models\CreditTransaction;
use App\Models\KycVerification;
use App\Models\Order;
use App\Models\SellerScore;
use App\Models\User;
use App\Models\VerifiedDirectory;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class DemoSeeder extends Seeder
{
    public function run(): void
    {
        $sellers = [
            [
                'name'          => 'Nimasha Perera',
                'mobile'        => '0771234001',
                'business_name' => 'Nimasha Fashion Store',
                'district'      => 'Colombo',
                'city'          => 'Nugegoda',
                'category'      => 'Fashion & Clothing',
                'badge'         => 'elite',
                'score'         => 92,
                'delivery_rate' => 94,
                'return_rate'   => 4,
                'orders'        => 320,
                'credits'       => 85,
                'kyc_status'    => 'approved',
                'status'        => 'active',
                'in_directory'  => true,
            ],
            [
                'name'          => 'Kasun Rajapaksa',
                'mobile'        => '0771234002',
                'business_name' => 'TechZone LK',
                'district'      => 'Gampaha',
                'city'          => 'Kadawatha',
                'category'      => 'Electronics & Gadgets',
                'badge'         => 'top_seller',
                'score'         => 85,
                'delivery_rate' => 88,
                'return_rate'   => 7,
                'orders'        => 215,
                'credits'       => 60,
                'kyc_status'    => 'approved',
                'status'        => 'active',
                'in_directory'  => true,
            ],
            [
                'name'          => 'Dilini Wickramasinghe',
                'mobile'        => '0771234003',
                'business_name' => 'Beauty & Beyond',
                'district'      => 'Kandy',
                'city'          => 'Peradeniya',
                'category'      => 'Beauty & Health',
                'badge'         => 'top_seller',
                'score'         => 81,
                'delivery_rate' => 85,
                'return_rate'   => 9,
                'orders'        => 178,
                'credits'       => 45,
                'kyc_status'    => 'approved',
                'status'        => 'active',
                'in_directory'  => true,
            ],
            [
                'name'          => 'Thilina Fernando',
                'mobile'        => '0771234004',
                'business_name' => 'Home Essentials LK',
                'district'      => 'Kalutara',
                'city'          => 'Panadura',
                'category'      => 'Home & Kitchen',
                'badge'         => 'trusted',
                'score'         => 74,
                'delivery_rate' => 80,
                'return_rate'   => 12,
                'orders'        => 134,
                'credits'       => 30,
                'kyc_status'    => 'approved',
                'status'        => 'active',
                'in_directory'  => true,
            ],
            [
                'name'          => 'Sanduni Jayawardena',
                'mobile'        => '0771234005',
                'business_name' => 'Kids World Store',
                'district'      => 'Galle',
                'city'          => 'Hikkaduwa',
                'category'      => 'Kids & Baby',
                'badge'         => 'trusted',
                'score'         => 71,
                'delivery_rate' => 78,
                'return_rate'   => 14,
                'orders'        => 98,
                'credits'       => 25,
                'kyc_status'    => 'approved',
                'status'        => 'active',
                'in_directory'  => true,
            ],
            [
                'name'          => 'Ruwan Senevirathne',
                'mobile'        => '0771234006',
                'business_name' => 'Sports Gear SL',
                'district'      => 'Matara',
                'city'          => 'Weligama',
                'category'      => 'Sports & Fitness',
                'badge'         => 'verified',
                'score'         => 65,
                'delivery_rate' => 72,
                'return_rate'   => 17,
                'orders'        => 67,
                'credits'       => 20,
                'kyc_status'    => 'approved',
                'status'        => 'active',
                'in_directory'  => true,
            ],
            [
                'name'          => 'Ishara Kumari',
                'mobile'        => '0771234007',
                'business_name' => 'Organic Ceylon',
                'district'      => 'Kurunegala',
                'city'          => 'Kuliyapitiya',
                'category'      => 'Food & Organic',
                'badge'         => 'verified',
                'score'         => 68,
                'delivery_rate' => 74,
                'return_rate'   => 15,
                'orders'        => 89,
                'credits'       => 22,
                'kyc_status'    => 'approved',
                'status'        => 'active',
                'in_directory'  => true,
            ],
            [
                'name'          => 'Chaminda Herath',
                'mobile'        => '0771234008',
                'business_name' => 'Auto Parts Direct',
                'district'      => 'Ratnapura',
                'city'          => 'Embilipitiya',
                'category'      => 'Automotive',
                'badge'         => 'verified',
                'score'         => 62,
                'delivery_rate' => 70,
                'return_rate'   => 18,
                'orders'        => 55,
                'credits'       => 15,
                'kyc_status'    => 'approved',
                'status'        => 'active',
                'in_directory'  => true,
            ],
            // Seller with pending KYC (not in directory)
            [
                'name'          => 'Nadeeka Silva',
                'mobile'        => '0771234009',
                'business_name' => 'Nadeeka Boutique',
                'district'      => 'Colombo',
                'city'          => 'Wellawatte',
                'category'      => 'Fashion & Clothing',
                'badge'         => null,
                'score'         => 0,
                'delivery_rate' => 0,
                'return_rate'   => 0,
                'orders'        => 0,
                'credits'       => 5,
                'kyc_status'    => 'pending',
                'status'        => 'active',
                'in_directory'  => false,
            ],
            // Seller with warning status
            [
                'name'          => 'Pradeep Gunaratne',
                'mobile'        => '0771234010',
                'business_name' => 'Budget Electronics',
                'district'      => 'Colombo',
                'city'          => 'Dehiwala',
                'category'      => 'Electronics & Gadgets',
                'badge'         => 'verified',
                'score'         => 38,
                'delivery_rate' => 45,
                'return_rate'   => 35,
                'orders'        => 42,
                'credits'       => 8,
                'kyc_status'    => 'approved',
                'status'        => 'active',
                'in_directory'  => false,
            ],
        ];

        $orderStatuses   = ['pending', 'confirmed', 'dispatched', 'in_transit', 'delivered', 'delivered', 'delivered', 'returned', 'failed'];
        $productNames    = ['Wireless Earbuds', 'Phone Case', 'Saree', 'T-Shirt', 'Face Cream', 'Shampoo', 'Toy Car', 'Spice Pack', 'Gym Bag', 'Rice Cooker', 'USB Cable', 'Sunglasses', 'Watch', 'Bag', 'Shoes'];
        $customerNames   = ['Amara Silva', 'Buddika Wijesinghe', 'Chamath Perera', 'Deepika Rathnayake', 'Eranga Fernando', 'Fathima Nizar', 'Gayan Jayasuriya', 'Hasini De Silva', 'Isuru Bandara', 'Janani Wickrama'];
        $districts       = ['Colombo', 'Gampaha', 'Kalutara', 'Kandy', 'Matale', 'Galle', 'Matara', 'Hambantota', 'Kurunegala', 'Ratnapura'];

        foreach ($sellers as $data) {
            // Skip if mobile already exists
            if (User::where('mobile', $data['mobile'])->exists()) {
                continue;
            }

            // Create user
            $user = User::create([
                'name'              => $data['name'],
                'mobile'            => $data['mobile'],
                'email'             => strtolower(str_replace(' ', '.', $data['name'])) . '@example.com',
                'password'          => Hash::make('Demo@1234'),
                'role'              => 'seller',
                'status'            => $data['status'],
                'mobile_verified'   => true,
                'mobile_verified_at'=> now()->subDays(rand(10, 120)),
                'business_name'     => $data['business_name'],
                'district'          => $data['district'],
                'city'              => $data['city'],
                'terms_accepted'    => true,
                'terms_accepted_at' => now()->subDays(rand(10, 120)),
            ]);

            // Credit wallet
            Credit::create(['user_id' => $user->id, 'balance' => $data['credits']]);
            CreditTransaction::create([
                'user_id'        => $user->id,
                'amount'         => $data['credits'],
                'type'           => 'free_assign',
                'note'           => 'Demo credits assigned',
                'performed_by'   => 1,
                'balance_before' => 0,
                'balance_after'  => $data['credits'],
            ]);

            // KYC
            KycVerification::create([
                'user_id'     => $user->id,
                'id_type'     => 'nic',
                'id_number'   => 'NIC' . rand(100000000, 999999999),
                'status'      => $data['kyc_status'],
                'reviewed_at' => $data['kyc_status'] === 'approved' ? now()->subDays(rand(5, 90)) : null,
                'reviewed_by' => $data['kyc_status'] === 'approved' ? 1 : null,
            ]);

            // Badge
            if ($data['badge']) {
                Badge::create([
                    'user_id'             => $user->id,
                    'level'               => $data['badge'],
                    'order_milestone'     => $data['orders'],
                    'level_achieved_at'   => now()->subDays(rand(1, 60)),
                ]);
            }

            // Score
            if ($data['score'] > 0) {
                $totalOrders    = $data['orders'];
                $deliveredCount = (int) round($totalOrders * $data['delivery_rate'] / 100);
                $returnedCount  = (int) round($totalOrders * $data['return_rate'] / 100);
                $failedCount    = max(0, $totalOrders - $deliveredCount - $returnedCount);

                SellerScore::create([
                    'user_id'           => $user->id,
                    'total_orders'      => $totalOrders,
                    'delivered_orders'  => $deliveredCount,
                    'returned_orders'   => $returnedCount,
                    'failed_orders'     => $failedCount,
                    'fake_orders'       => rand(0, 2),
                    'delivery_rate'     => $data['delivery_rate'],
                    'return_rate'       => $data['return_rate'],
                    'score'             => $data['score'],
                    'rating'            => $data['score'] >= 60 ? 'good' : ($data['score'] >= 30 ? 'warning' : 'suspended'),
                    'last_calculated_at'=> now()->subHours(rand(1, 48)),
                ]);
            }

            // Orders
            if ($data['orders'] > 0) {
                $orderCount = min($data['orders'], 25); // seed up to 25 orders per seller
                for ($i = 0; $i < $orderCount; $i++) {
                    $status   = $orderStatuses[array_rand($orderStatuses)];
                    $district = $districts[array_rand($districts)];
                    Order::create([
                        'order_number'      => 'COD' . strtoupper(substr(md5(uniqid()), 0, 8)),
                        'seller_id'         => $user->id,
                        'customer_name'     => $customerNames[array_rand($customerNames)],
                        'customer_phone'    => '077' . rand(1000000, 9999999),
                        'customer_address'  => rand(1, 200) . '/' . rand(1, 50) . ' Main Street',
                        'customer_city'     => $district,
                        'customer_district' => $district,
                        'product_name'      => $productNames[array_rand($productNames)],
                        'quantity'          => rand(1, 3),
                        'cod_amount'        => rand(500, 8000) + 0.00,
                        'status'            => $status,
                        'courier_waybill_id'=> 'WB' . strtoupper(substr(md5(uniqid()), 0, 10)),
                        'courier_name'      => 'MockCourier',
                        'is_fake'           => 0,
                        'dispatched_at'     => in_array($status, ['dispatched','in_transit','delivered','returned','failed']) ? now()->subDays(rand(1,30)) : null,
                        'delivered_at'      => $status === 'delivered' ? now()->subDays(rand(1,20)) : null,
                        'returned_at'       => $status === 'returned' ? now()->subDays(rand(1,15)) : null,
                        'created_at'        => now()->subDays(rand(1, 90)),
                        'updated_at'        => now()->subDays(rand(0, 5)),
                    ]);
                }
            }

            // Verified directory listing
            if ($data['in_directory']) {
                VerifiedDirectory::create([
                    'user_id'        => $user->id,
                    'display_name'   => $data['business_name'],
                    'category'       => $data['category'],
                    'contact_number' => $data['mobile'],
                    'description'    => 'Trusted ' . $data['category'] . ' seller from ' . $data['district'] . ', Sri Lanka.',
                    'is_visible'     => true,
                    'sort_order'     => rand(1, 100),
                ]);
            }
        }

        $this->command->info('Demo seeder: ' . count($sellers) . ' sellers created with orders, badges, scores, and directory listings.');
    }
}
