<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('orders', function (Blueprint $table) {
            $table->id();
            $table->string('order_number', 20)->unique();  // COD-2024-000001
            $table->foreignId('seller_id')->constrained('users')->onDelete('cascade');

            // Customer Info
            $table->string('customer_name');
            $table->string('customer_phone', 15);
            $table->string('customer_alt_phone', 15)->nullable();
            $table->text('customer_address');
            $table->string('customer_city');
            $table->string('customer_district');
            $table->string('customer_postal_code')->nullable();

            // Product Info
            $table->string('product_name');
            $table->text('product_description')->nullable();
            $table->integer('quantity')->default(1);
            $table->decimal('cod_amount', 10, 2);          // Amount to collect from customer
            $table->decimal('declared_value', 10, 2)->nullable();
            $table->string('special_instructions')->nullable();

            // Courier / Tracking
            $table->string('courier_waybill_id')->nullable()->unique();
            $table->string('courier_tracking_url')->nullable();
            $table->string('courier_name')->nullable();

            // Status
            $table->enum('status', [
                'pending',          // Created, not yet sent
                'confirmed',        // Confirmed by admin/seller
                'dispatched',       // Picked up by courier
                'in_transit',       // On the way
                'out_for_delivery', // Last mile
                'delivered',        // Successfully delivered
                'failed',           // Delivery failed
                'returned',         // Returned to seller
                'cancelled',        // Cancelled
            ])->default('pending');

            $table->boolean('is_fake')->default(false);
            $table->text('admin_note')->nullable();
            $table->timestamp('dispatched_at')->nullable();
            $table->timestamp('delivered_at')->nullable();
            $table->timestamp('returned_at')->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->index(['seller_id', 'status']);
            $table->index('order_number');
            $table->index('customer_phone');
            $table->index('created_at');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('orders');
    }
};
