<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // GRN (Goods Receipt Note) — stock-in records
        if (!Schema::hasTable('grns')) {
        Schema::create('grns', function (Blueprint $table) {
            $table->id();
            $table->foreignId('seller_id')->constrained('users')->onDelete('cascade');
            $table->foreignId('product_id')->nullable()->constrained('products')->onDelete('set null');
            $table->string('item_code', 50)->nullable();
            $table->date('grn_date');
            $table->decimal('selling_value', 12, 2)->default(0);
            $table->decimal('actual_value', 12, 2)->default(0);
            $table->integer('quantity')->default(0);
            $table->text('description')->nullable();
            $table->timestamps();

            $table->index(['seller_id', 'grn_date']);
        }); }

        // Inventory returns — items returned to seller stock
        if (!Schema::hasTable('inventory_returns')) {
        Schema::create('inventory_returns', function (Blueprint $table) {
            $table->id();
            $table->foreignId('seller_id')->constrained('users')->onDelete('cascade');
            $table->foreignId('order_id')->nullable()->constrained('orders')->onDelete('set null');
            $table->string('waybill_id', 50)->nullable();
            $table->string('item_code', 50)->nullable();
            $table->string('item_name', 200)->nullable();
            $table->integer('quantity')->default(1);
            $table->date('returned_date')->nullable();
            $table->string('type', 20)->default('return'); // return, exchange
            $table->text('note')->nullable();
            $table->timestamps();

            $table->index('seller_id');
        }); }
    }

    public function down(): void
    {
        Schema::dropIfExists('inventory_returns');
        Schema::dropIfExists('grns');
    }
};
