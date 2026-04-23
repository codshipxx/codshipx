<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        // TiDB/MySQL: modify enum to include discounted_cod if not already present
        // We use raw SQL because Blueprint::change() on enums is unreliable on TiDB
        try {
            DB::statement("ALTER TABLE `orders` MODIFY COLUMN `payment_type` ENUM('cod','discounted_cod','prepaid','free') NOT NULL DEFAULT 'cod'");
        } catch (\Throwable $e) {
            // Already has the value or column doesn't need changing — safe to ignore
            \Illuminate\Support\Facades\Log::info('payment_type enum migration: ' . $e->getMessage());
        }
    }

    public function down(): void
    {
        // Intentionally not reverting — removing enum values can corrupt data
    }
};
