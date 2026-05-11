<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('cod_payment_entries')) {
            return;
        }

        DB::statement("ALTER TABLE cod_payment_entries MODIFY status ENUM('ongoing','pending','received') NOT NULL DEFAULT 'pending'");
    }

    public function down(): void
    {
        if (!Schema::hasTable('cod_payment_entries')) {
            return;
        }

        // Map unsupported value before shrinking enum.
        DB::table('cod_payment_entries')->where('status', 'ongoing')->update(['status' => 'pending']);
        DB::statement("ALTER TABLE cod_payment_entries MODIFY status ENUM('pending','received') NOT NULL DEFAULT 'pending'");
    }
};
