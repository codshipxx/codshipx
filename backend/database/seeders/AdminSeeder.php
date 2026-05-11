<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class AdminSeeder extends Seeder
{
    public function run(): void
    {
        $mobile = '0711000000';
        $email = 'admin@codplatform.lk';

        $adminByEmail = User::where('email', $email)->first();
        $adminByMobile = User::where('mobile', $mobile)->first();

        // Prefer the existing account bound to the configured admin email.
        // If only mobile exists, use it; if neither exists, create a new one.
        $admin = $adminByEmail ?: $adminByMobile;

        if (!$admin) {
            $admin = new User();
            $admin->mobile = $mobile;
            $admin->email = $email;
        }

        // Avoid unique index collisions when legacy data contains conflicting rows.
        if (!$admin->email) {
            $admin->email = $email;
        }
        if (!$admin->mobile) {
            $admin->mobile = $mobile;
        }

        $admin->name = 'Platform Admin';
        $admin->business_name = 'COD Platform';
        $admin->password = Hash::make(env('ADMIN_SEED_PASSWORD', 'Admin@1234'));
        $admin->role = 'admin';
        $admin->status = 'active';
        $admin->mobile_verified = true;
        $admin->terms_accepted = true;
        $admin->save();

        // Init credit wallet for admin (balance 0 — admins don't need credits)
        \App\Models\Credit::firstOrCreate(
            ['user_id' => $admin->id],
            ['balance' => 0]
        );

        $this->command->info("Admin created: mobile=0711000000 password=" . env('ADMIN_SEED_PASSWORD', 'Admin@1234'));
    }
}
