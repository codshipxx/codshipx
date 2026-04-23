<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            if (!Schema::hasColumn('users', 'seller_approved_at')) {
                $table->timestamp('seller_approved_at')->nullable()->after('status');
            }

            if (!Schema::hasColumn('users', 'preferred_theme')) {
                $table->string('preferred_theme', 20)->default('dark')->after('seller_approved_at');
            }
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            if (Schema::hasColumn('users', 'preferred_theme')) {
                $table->dropColumn('preferred_theme');
            }

            if (Schema::hasColumn('users', 'seller_approved_at')) {
                $table->dropColumn('seller_approved_at');
            }
        });
    }
};