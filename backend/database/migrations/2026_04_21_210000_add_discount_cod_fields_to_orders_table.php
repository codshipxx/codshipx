<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            if (!Schema::hasColumn('orders', 'payment_slip_path')) {
                $table->string('payment_slip_path')->nullable()->after('delivery_charge');
            }
            if (!Schema::hasColumn('orders', 'discount_cod_remark')) {
                $table->text('discount_cod_remark')->nullable()->after('payment_slip_path');
            }
        });
    }

    public function down(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            if (Schema::hasColumn('orders', 'discount_cod_remark')) {
                $table->dropColumn('discount_cod_remark');
            }
            if (Schema::hasColumn('orders', 'payment_slip_path')) {
                $table->dropColumn('payment_slip_path');
            }
        });
    }
};
