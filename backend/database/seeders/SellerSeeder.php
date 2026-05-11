<?php

namespace Database\Seeders;

use App\Models\Badge;
use App\Models\Credit;
use App\Models\KycVerification;
use App\Models\SellerScore;
use App\Models\User;
use App\Models\VerifiedDirectory;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Schema;

class SellerSeeder extends Seeder
{
    public function run(): void
    {
        $sellers = [
            [
                'name'          => 'Nimal Perera',
                'business_name' => 'NP Electronics',
                'mobile'        => '0771234001',
                'email'         => 'nimal@npelectronics.lk',
                'district'      => 'Colombo',
                'city'          => 'Nugegoda',
                'address'       => '45/2, High Level Road, Nugegoda, Colombo',
                'score'         => ['delivery_rate' => 96, 'return_rate' => 4, 'score' => 96, 'total_orders' => 1240, 'delivered' => 1190, 'returned' => 50],
                'badge'         => ['type' => 'elite', 'label' => 'Elite Seller', 'color' => '#FFD700'],
                'directory'     => ['tagline' => 'Sri Lanka\'s #1 electronics reseller', 'category' => 'Electronics', 'is_visible' => true, 'rating' => 4.9, 'review_count' => 340],
                'credits'       => 85,
            ],
            [
                'name'          => 'Kamani Silva',
                'business_name' => 'Kamani Fashion',
                'mobile'        => '0772345002',
                'email'         => 'kamani@kamanifashion.lk',
                'district'      => 'Gampaha',
                'city'          => 'Negombo',
                'address'       => '12, Sea Street, Negombo, Gampaha',
                'score'         => ['delivery_rate' => 94, 'return_rate' => 6, 'score' => 91, 'total_orders' => 980, 'delivered' => 922, 'returned' => 58],
                'badge'         => ['type' => 'top_seller', 'label' => 'Top Seller', 'color' => '#98CC40'],
                'directory'     => ['tagline' => 'Trendy fashion at your doorstep', 'category' => 'Fashion', 'is_visible' => true, 'rating' => 4.8, 'review_count' => 212],
                'credits'       => 60,
            ],
            [
                'name'          => 'Suresh Bandara',
                'business_name' => 'SB Home Essentials',
                'mobile'        => '0773456003',
                'email'         => 'suresh@sbhome.lk',
                'district'      => 'Kandy',
                'city'          => 'Peradeniya',
                'address'       => '88, Rajapihilla Road, Peradeniya, Kandy',
                'score'         => ['delivery_rate' => 92, 'return_rate' => 8, 'score' => 88, 'total_orders' => 730, 'delivered' => 672, 'returned' => 58],
                'badge'         => ['type' => 'trusted', 'label' => 'Trusted', 'color' => '#60a5fa'],
                'directory'     => ['tagline' => 'Quality home goods since 2019', 'category' => 'Home & Garden', 'is_visible' => true, 'rating' => 4.7, 'review_count' => 185],
                'credits'       => 45,
            ],
            [
                'name'          => 'Dilani Fernando',
                'business_name' => 'Dilani Beauty Hub',
                'mobile'        => '0774567004',
                'email'         => 'dilani@beautyHub.lk',
                'district'      => 'Galle',
                'city'          => 'Hikkaduwa',
                'address'       => '33, Beach Road, Hikkaduwa, Galle',
                'score'         => ['delivery_rate' => 91, 'return_rate' => 9, 'score' => 86, 'total_orders' => 610, 'delivered' => 555, 'returned' => 55],
                'badge'         => ['type' => 'trusted', 'label' => 'Trusted', 'color' => '#60a5fa'],
                'directory'     => ['tagline' => 'Premium beauty & skincare products', 'category' => 'Beauty', 'is_visible' => true, 'rating' => 4.7, 'review_count' => 162],
                'credits'       => 38,
            ],
            [
                'name'          => 'Ranga Wickramasinghe',
                'business_name' => 'RW Sports',
                'mobile'        => '0775678005',
                'email'         => 'ranga@rwsports.lk',
                'district'      => 'Colombo',
                'city'          => 'Dehiwala',
                'address'       => '7, Galle Road, Dehiwala, Colombo',
                'score'         => ['delivery_rate' => 90, 'return_rate' => 10, 'score' => 83, 'total_orders' => 540, 'delivered' => 486, 'returned' => 54],
                'badge'         => ['type' => 'verified', 'label' => 'Verified', 'color' => '#a78bfa'],
                'directory'     => ['tagline' => 'Sports gear for every champion', 'category' => 'Sports', 'is_visible' => true, 'rating' => 4.6, 'review_count' => 134],
                'credits'       => 30,
            ],
            [
                'name'          => 'Thilini Jayawardena',
                'business_name' => 'Kids World LK',
                'mobile'        => '0776789006',
                'email'         => 'thilini@kidsworldlk.com',
                'district'      => 'Colombo',
                'city'          => 'Malabe',
                'address'       => '19, IT Park Road, Malabe, Colombo',
                'score'         => ['delivery_rate' => 89, 'return_rate' => 11, 'score' => 80, 'total_orders' => 480, 'delivered' => 427, 'returned' => 53],
                'badge'         => ['type' => 'verified', 'label' => 'Verified', 'color' => '#a78bfa'],
                'directory'     => ['tagline' => 'Safe & fun toys for your little ones', 'category' => 'Baby & Kids', 'is_visible' => true, 'rating' => 4.6, 'review_count' => 118],
                'credits'       => 25,
            ],
            [
                'name'          => 'Kasun Rathnayake',
                'business_name' => 'Kasun Tech Shop',
                'mobile'        => '0777890007',
                'email'         => 'kasun@kasuntech.lk',
                'district'      => 'Kurunegala',
                'city'          => 'Kurunegala',
                'address'       => '55, Station Road, Kurunegala',
                'score'         => ['delivery_rate' => 88, 'return_rate' => 12, 'score' => 76, 'total_orders' => 390, 'delivered' => 343, 'returned' => 47],
                'badge'         => ['type' => 'verified', 'label' => 'Verified', 'color' => '#a78bfa'],
                'directory'     => ['tagline' => 'Affordable tech accessories island-wide', 'category' => 'Electronics', 'is_visible' => true, 'rating' => 4.5, 'review_count' => 97],
                'credits'       => 20,
            ],
            [
                'name'          => 'Anusha Dissanayake',
                'business_name' => 'Anusha Organic',
                'mobile'        => '0778901008',
                'email'         => 'anusha@anushaorganic.lk',
                'district'      => 'Ratnapura',
                'city'          => 'Ratnapura',
                'address'       => '3, Market Lane, Ratnapura',
                'score'         => ['delivery_rate' => 87, 'return_rate' => 13, 'score' => 72, 'total_orders' => 310, 'delivered' => 270, 'returned' => 40],
                'badge'         => ['type' => 'verified', 'label' => 'Verified', 'color' => '#a78bfa'],
                'directory'     => ['tagline' => 'Pure organic food from Sabaragamuwa', 'category' => 'Food & Organic', 'is_visible' => true, 'rating' => 4.5, 'review_count' => 83],
                'credits'       => 18,
            ],
        ];

        foreach ($sellers as $data) {
            $user = User::firstOrCreate(
                ['mobile' => $data['mobile']],
                [
                    'name'            => $data['name'],
                    'business_name'   => $data['business_name'],
                    'email'           => $data['email'],
                    'password'        => Hash::make('Seller@1234'),
                    'role'            => 'seller',
                    'status'          => 'active',
                    'mobile_verified' => true,
                    'terms_accepted'  => true,
                    'district'        => $data['district'],
                    'city'            => $data['city'],
                    'address'         => $data['address'],
                ]
            );

            // client_id (if not set by boot — run manually for seeded users)
            if (Schema::hasColumn('users', 'client_id') && !$user->client_id) {
                $user->update(['client_id' => 'CSX-' . str_pad((string) ($user->id % 10000), 4, '0', STR_PAD_LEFT)]);
            }

            // KYC approved
            KycVerification::firstOrCreate(
                ['user_id' => $user->id],
                [
                    'status' => 'approved',
                    'id_type' => 'nic',
                    'id_number' => 'NIC' . str_pad($user->id, 8, '0', STR_PAD_LEFT),
                    'business_name' => $data['business_name'],
                    'reviewed_at' => now(),
                ]
            );

            // Credits
            Credit::firstOrCreate(
                ['user_id' => $user->id],
                ['balance' => $data['credits']]
            );

            // Score
            $s = $data['score'];
            SellerScore::updateOrCreate(
                ['user_id' => $user->id],
                [
                    'total_orders'    => $s['total_orders'],
                    'delivered_orders'=> $s['delivered'],
                    'returned_orders' => $s['returned'],
                    'delivery_rate'   => $s['delivery_rate'],
                    'return_rate'     => $s['return_rate'],
                    'score'           => $s['score'],
                ]
            );

            // Badge
            $b = $data['badge'];
            Badge::updateOrCreate(
                ['user_id' => $user->id],
                [
                    'level' => $b['type'],
                    'order_milestone' => $s['total_orders'],
                    'level_achieved_at' => now(),
                ]
            );

            // Directory
            $d = $data['directory'];
            VerifiedDirectory::updateOrCreate(
                ['user_id' => $user->id],
                [
                    'display_name' => $data['business_name'],
                    'category' => $d['category'],
                    'contact_number' => $data['mobile'],
                    'description' => $d['tagline'],
                    'is_visible' => $d['is_visible'],
                    'sort_order' => 0,
                ]
            );

            $clientId = Schema::hasColumn('users', 'client_id') ? ($user->client_id ?? 'pending-client-id') : 'client-id-column-missing';

            $this->command->info("Seeded seller: {$data['business_name']} ({$clientId})");
        }
    }
}
