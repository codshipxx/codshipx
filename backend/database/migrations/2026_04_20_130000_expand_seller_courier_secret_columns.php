<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('seller_courier_accounts')) {
            return;
        }

        DB::statement('ALTER TABLE seller_courier_accounts MODIFY client_id TEXT NOT NULL');
        DB::statement('ALTER TABLE seller_courier_accounts MODIFY api_key TEXT NOT NULL');
        DB::statement('ALTER TABLE seller_courier_accounts MODIFY api_secret TEXT NULL');
    }

    public function down(): void
    {
        if (!Schema::hasTable('seller_courier_accounts')) {
            return;
        }

        DB::statement('ALTER TABLE seller_courier_accounts MODIFY client_id VARCHAR(100) NOT NULL');
        DB::statement('ALTER TABLE seller_courier_accounts MODIFY api_key VARCHAR(255) NOT NULL');
        DB::statement('ALTER TABLE seller_courier_accounts MODIFY api_secret VARCHAR(255) NULL');
    }
};