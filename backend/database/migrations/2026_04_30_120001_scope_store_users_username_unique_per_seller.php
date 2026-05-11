<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::table('store_users', function (Blueprint $table) {
            // Drop legacy global unique(username) and replace with seller-scoped uniqueness.
            try {
                $table->dropUnique('store_users_username_unique');
            } catch (\Throwable $e) {
                // Index may already be removed or named differently in some environments.
            }

            try {
                $table->unique(['seller_id', 'username'], 'store_users_seller_id_username_unique');
            } catch (\Throwable $e) {
                // Composite unique may already exist.
            }
        });
    }

    public function down(): void
    {
        Schema::table('store_users', function (Blueprint $table) {
            try {
                $table->dropUnique('store_users_seller_id_username_unique');
            } catch (\Throwable $e) {
                // No-op if missing.
            }

            try {
                $table->unique('username', 'store_users_username_unique');
            } catch (\Throwable $e) {
                // No-op if already present.
            }
        });
    }
};
