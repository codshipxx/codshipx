<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('credit_packages', function (Blueprint $table) {
            $table->id();
            $table->string('name');                    // e.g. "Starter Pack"
            $table->integer('credits');                // Number of credits
            $table->decimal('price', 10, 2);           // Price in LKR
            $table->boolean('is_active')->default(true);
            $table->integer('bonus_credits')->default(0);
            $table->string('description')->nullable();
            $table->timestamps();
        });

        Schema::create('credits', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->onDelete('cascade');
            $table->integer('balance')->default(0);
            $table->timestamps();

            $table->unique('user_id');
        });

        Schema::create('credit_transactions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->onDelete('cascade');
            $table->integer('amount');              // positive = add, negative = deduct
            $table->enum('type', ['purchase', 'free_assign', 'order_deduction', 'refund', 'adjustment']);
            $table->string('reference')->nullable(); // order ID or payment ref
            $table->text('note')->nullable();
            $table->foreignId('performed_by')->nullable()->constrained('users');
            $table->integer('balance_before')->default(0);
            $table->integer('balance_after')->default(0);
            $table->timestamps();

            $table->index(['user_id', 'type']);
            $table->index('created_at');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('credit_transactions');
        Schema::dropIfExists('credits');
        Schema::dropIfExists('credit_packages');
    }
};
