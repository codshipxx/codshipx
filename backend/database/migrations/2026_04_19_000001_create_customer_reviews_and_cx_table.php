<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        // Customer (CX) profiles — built automatically from orders
        Schema::create('customers', function (Blueprint $table) {
            $table->id();
            $table->string('mobile', 20)->unique();
            $table->string('name')->nullable();
            $table->string('address')->nullable();
            $table->string('city')->nullable();
            $table->string('district')->nullable();
            $table->integer('total_orders')->default(0);
            $table->integer('returned_orders')->default(0);
            $table->integer('delivered_orders')->default(0);
            $table->boolean('is_blacklisted')->default(false);
            $table->string('blacklist_reason')->nullable();
            $table->boolean('mobile_verified')->default(false);
            $table->timestamps();
        });

        // Reviews / complaints from customers (CX) about sellers
        Schema::create('customer_reviews', function (Blueprint $table) {
            $table->id();
            $table->foreignId('seller_id')->constrained('users')->onDelete('cascade');
            $table->string('cx_mobile', 20);
            $table->string('cx_name')->nullable();
            $table->enum('type', ['review', 'complaint', 'compliment'])->default('review');
            $table->tinyInteger('rating')->nullable()->comment('1-5');
            $table->text('message');
            $table->enum('status', ['pending', 'reviewed', 'resolved', 'dismissed'])->default('pending');
            $table->text('admin_note')->nullable();
            $table->timestamp('resolved_at')->nullable();
            $table->timestamps();
        });

        // CX OTP for review/complaint login
        Schema::create('cx_otp_verifications', function (Blueprint $table) {
            $table->id();
            $table->string('mobile', 20);
            $table->string('otp');
            $table->boolean('used')->default(false);
            $table->tinyInteger('attempts')->default(0);
            $table->timestamp('expires_at');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('cx_otp_verifications');
        Schema::dropIfExists('customer_reviews');
        Schema::dropIfExists('customers');
    }
};
