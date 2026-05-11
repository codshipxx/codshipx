<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasTable('cod_payment_entries')) {
            return;
        }

        Schema::table('cod_payment_entries', function (Blueprint $table) {
            if (!Schema::hasColumn('cod_payment_entries', 'delivered_by')) {
                $table->string('delivered_by', 200)->nullable()->after('payment_date');
            }
            if (!Schema::hasColumn('cod_payment_entries', 'delivery_status')) {
                $table->string('delivery_status', 120)->nullable()->after('delivered_by');
            }
        });
    }

    public function down(): void
    {
        if (!Schema::hasTable('cod_payment_entries')) {
            return;
        }

        Schema::table('cod_payment_entries', function (Blueprint $table) {
            if (Schema::hasColumn('cod_payment_entries', 'delivery_status')) {
                $table->dropColumn('delivery_status');
            }
            if (Schema::hasColumn('cod_payment_entries', 'delivered_by')) {
                $table->dropColumn('delivered_by');
            }
        });
    }
};
