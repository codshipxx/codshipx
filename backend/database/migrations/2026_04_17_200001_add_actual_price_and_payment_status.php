<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        // Add actual_price to products table
        if (Schema::hasTable('products') && !Schema::hasColumn('products', 'actual_price')) {
            Schema::table('products', function (Blueprint $table) {
                $table->decimal('actual_price', 10, 2)->nullable()->after('selling_price');
            });
        }

        // Add payment_status to orders table
        if (Schema::hasTable('orders')) {
            Schema::table('orders', function (Blueprint $table) {
                if (!Schema::hasColumn('orders', 'payment_status')) {
                    $table->enum('payment_status', ['not_paid', 'paid'])->default('not_paid')->after('status');
                }
                if (!Schema::hasColumn('orders', 'dispatch_remarks')) {
                    $table->string('dispatch_remarks', 500)->nullable()->after('remarks');
                }
                if (!Schema::hasColumn('orders', 'deliver_name')) {
                    $table->string('deliver_name', 200)->nullable()->after('dispatch_remarks');
                }
            });
        }
    }

    public function down(): void
    {
        Schema::table('products', function (Blueprint $table) {
            $table->dropColumnIfExists('actual_price');
        });
        Schema::table('orders', function (Blueprint $table) {
            $table->dropColumnIfExists('payment_status');
            $table->dropColumnIfExists('dispatch_remarks');
            $table->dropColumnIfExists('deliver_name');
        });
    }
};
