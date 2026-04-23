<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class AdminSeeder extends Seeder
{
    public function run(): void
    {
        $admin = User::firstOrCreate(
            ['mobile' => '0711000000'],
            [
                'name'             => 'Platform Admin',
                'business_name'    => 'COD Platform',
                'password'         => Hash::make(env('ADMIN_SEED_PASSWORD', 'Admin@1234')),
                'role'             => 'admin',
                'status'           => 'active',
                'mobile_verified'  => true,
                'terms_accepted'   => true,
                'email'            => 'admin@codplatform.lk',
            ]
        );

        // Init credit wallet for admin (balance 0 — admins don't need credits)
        \App\Models\Credit::firstOrCreate(
            ['user_id' => $admin->id],
            ['balance' => 0]
        );

        $this->command->info("Admin created: mobile=0711000000 password=" . env('ADMIN_SEED_PASSWORD', 'Admin@1234'));
    }
}
