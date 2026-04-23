<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        // Add logistics fields to orders table
        Schema::table('orders', function (Blueprint $table) {
            // Waybill / courier
            $table->string('waybill_number', 50)->nullable()->after('order_number');  // seller's own waybill ref
            $table->string('customer_phone_2', 15)->nullable()->after('customer_alt_phone');

            // Financials
            $table->decimal('delivery_charge', 10, 2)->default(0)->after('cod_amount');
            $table->decimal('actual_delivery_charge', 10, 2)->nullable()->after('delivery_charge');
            $table->decimal('return_charges', 10, 2)->default(0)->after('actual_delivery_charge');
            $table->enum('payment_type', ['cod', 'prepaid', 'free'])->default('cod')->after('return_charges');

            // Logistics
            $table->decimal('weight', 8, 2)->nullable()->after('payment_type');
            $table->string('deliver_id')->nullable()->after('weight');   // courier company name/id
            $table->text('dispatch_remarks')->nullable()->after('deliver_id');
            $table->string('lead_source', 100)->nullable()->after('dispatch_remarks');
            $table->text('seller_note')->nullable()->after('lead_source');

            // Status extensions
            $table->boolean('is_draft')->default(false)->after('is_fake');
            $table->boolean('is_bulk')->default(false)->after('is_draft');
            $table->timestamp('exchange_at')->nullable()->after('returned_at');
        });

        // Update order status enum to include all logistics statuses
        // MySQL approach: modify enum
        Schema::table('orders', function (Blueprint $table) {
            $table->string('order_status_extended', 30)->nullable()->after('status');
            // extended statuses: draft, new, dispatched, ongoing, return, return_received, exchange, exchange_received, warranty, delivered, cancelled
        });
    }

    public function down(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $table->dropColumn([
                'waybill_number', 'customer_phone_2',
                'delivery_charge', 'actual_delivery_charge', 'return_charges', 'payment_type',
                'weight', 'deliver_id', 'dispatch_remarks', 'lead_source', 'seller_note',
                'is_draft', 'is_bulk', 'exchange_at', 'order_status_extended',
            ]);
        });
    }
};
