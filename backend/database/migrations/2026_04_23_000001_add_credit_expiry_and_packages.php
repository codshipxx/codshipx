<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // ── 1. Add expires_at to credit_transactions ─────────────
        if (Schema::hasTable('credit_transactions') && !Schema::hasColumn('credit_transactions', 'expires_at')) {
            Schema::table('credit_transactions', function (Blueprint $table) {
                $table->timestamp('expires_at')->nullable()->after('balance_after');
            });
        }

        // ── 2. credit_packages — add missing columns one by one ──
        // TiDB does not support multiple ADD COLUMN in one ALTER TABLE reliably
        if (Schema::hasTable('credit_packages')) {
            if (!Schema::hasColumn('credit_packages', 'is_popular')) {
                Schema::table('credit_packages', function (Blueprint $table) {
                    $table->boolean('is_popular')->default(false)->after('is_active');
                });
            }
            if (!Schema::hasColumn('credit_packages', 'expiry_days')) {
                Schema::table('credit_packages', function (Blueprint $table) {
                    $table->integer('expiry_days')->default(90);
                });
            }
            if (!Schema::hasColumn('credit_packages', 'sort_order')) {
                Schema::table('credit_packages', function (Blueprint $table) {
                    $table->integer('sort_order')->default(0);
                });
            }
        } else {
            Schema::create('credit_packages', function (Blueprint $table) {
                $table->id();
                $table->string('name');
                $table->integer('credits');
                $table->decimal('price', 10, 2);
                $table->integer('bonus_credits')->default(0);
                $table->string('description')->nullable();
                $table->boolean('is_active')->default(true);
                $table->boolean('is_popular')->default(false);
                $table->integer('expiry_days')->default(90);
                $table->integer('sort_order')->default(0);
                $table->timestamps();
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasColumn('credit_transactions', 'expires_at')) {
            Schema::table('credit_transactions', function (Blueprint $table) {
                $table->dropColumn('expires_at');
            });
        }

        foreach (['is_popular', 'expiry_days', 'sort_order'] as $col) {
            if (Schema::hasColumn('credit_packages', $col)) {
                Schema::table('credit_packages', function (Blueprint $table) use ($col) {
                    $table->dropColumn($col);
                });
            }
        }
    }
};
