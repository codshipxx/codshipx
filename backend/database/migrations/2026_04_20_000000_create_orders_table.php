<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('orders', function (Blueprint $table) {
            $table->id();
            $table->string('order_code');
            $table->unsignedBigInteger('company_id');
            $table->string('store_name');
            $table->timestamp('created_date');
            $table->string('customer_name');
            $table->string('order_address');
            $table->string('district_name');
            $table->string('city_name');
            $table->string('customer_phone_1');
            $table->string('customer_phone_2')->nullable();
            $table->string('lead_source')->nullable();
            $table->string('status');
            $table->integer('total_order_count_by_customer')->default(1);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('orders');
    }
};
