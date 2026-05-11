<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        if (!Schema::hasTable('seller_scores')) {
            return;
        }

        if (!Schema::hasColumn('seller_scores', 'total_score')) {
            Schema::table('seller_scores', function (Blueprint $table) {
                $table->decimal('total_score', 5, 2)->nullable()->after('score');
            });
        }

        // Backfill legacy-compatible column from current score values.
        DB::table('seller_scores')->update([
            'total_score' => DB::raw('score'),
        ]);
    }

    public function down(): void
    {
        if (!Schema::hasTable('seller_scores')) {
            return;
        }

        if (Schema::hasColumn('seller_scores', 'total_score')) {
            Schema::table('seller_scores', function (Blueprint $table) {
                $table->dropColumn('total_score');
            });
        }
    }
};
