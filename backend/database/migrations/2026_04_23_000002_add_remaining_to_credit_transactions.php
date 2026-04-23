<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('credit_transactions') && !Schema::hasColumn('credit_transactions', 'remaining')) {
            Schema::table('credit_transactions', function (Blueprint $table) {
                // Tracks how many credits from this batch are still unconsumed
                // NULL = not a credit-granting transaction (deductions, refunds)
                $table->integer('remaining')->nullable()->after('expires_at');
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasColumn('credit_transactions', 'remaining')) {
            Schema::table('credit_transactions', function (Blueprint $table) {
                $table->dropColumn('remaining');
            });
        }
    }
};
