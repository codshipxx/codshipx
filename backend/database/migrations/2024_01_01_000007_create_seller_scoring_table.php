<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('seller_scores', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->onDelete('cascade')->unique();
            $table->integer('total_orders')->default(0);
            $table->integer('delivered_orders')->default(0);
            $table->integer('returned_orders')->default(0);
            $table->integer('failed_orders')->default(0);
            $table->integer('fake_orders')->default(0);
            $table->decimal('delivery_rate', 5, 2)->default(0);   // %
            $table->decimal('return_rate', 5, 2)->default(0);     // %
            $table->decimal('score', 5, 2)->default(100);         // 0-100
            $table->enum('rating', ['good', 'warning', 'suspended'])->default('good');
            $table->timestamp('last_calculated_at')->nullable();
            $table->timestamps();
        });

        Schema::create('badges', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->onDelete('cascade')->unique();
            $table->enum('level', ['none', 'verified', 'trusted', 'top_seller', 'elite'])->default('none');
            $table->integer('order_milestone')->default(0);        // Orders needed for next badge
            $table->timestamp('level_achieved_at')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('badges');
        Schema::dropIfExists('seller_scores');
    }
};
