<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('cod_payment_entries')) {
            return;
        }

        Schema::create('cod_payment_entries', function (Blueprint $table) {
            $table->id();
            $table->foreignId('seller_id')->constrained('users')->onDelete('cascade');
            $table->foreignId('order_id')->nullable()->constrained('orders')->nullOnDelete();

            $table->enum('status', ['pending', 'received'])->default('pending');
            $table->date('payment_date')->nullable();

            $table->string('courier_name', 200)->nullable();
            $table->string('waybill_number', 80)->nullable();
            $table->string('order_number', 40)->nullable();
            $table->string('customer_name', 255)->nullable();

            $table->decimal('parcel_amount', 14, 2)->default(0);
            $table->decimal('delivery_fee', 14, 2)->default(0);
            $table->decimal('return_fee', 14, 2)->default(0);
            $table->decimal('cod_commission_fee_percent', 7, 3)->default(0);
            $table->decimal('previous_credit_balance', 14, 2)->default(0);

            $table->decimal('cod_commission_amount', 14, 2)->default(0);
            $table->decimal('sub_pay_amount', 14, 2)->default(0);
            $table->decimal('pay_amount', 14, 2)->default(0);

            $table->enum('source_type', ['manual', 'csv', 'excel', 'fardar_api'])->default('manual');
            $table->string('source_file', 255)->nullable();
            $table->json('meta')->nullable();
            $table->timestamps();

            $table->index(['seller_id', 'status']);
            $table->index(['seller_id', 'payment_date']);
            $table->index('waybill_number');
            $table->index('order_number');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('cod_payment_entries');
    }
};
