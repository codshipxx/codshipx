<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        // ── Contacts ────────────────────────────────────────────────
        Schema::create('contacts', function (Blueprint $table) {
            $table->id();
            $table->foreignId('seller_id')->constrained('users')->onDelete('cascade');
            $table->string('contact_name');
            $table->string('phone1', 20)->nullable();
            $table->string('phone2', 20)->nullable();
            $table->string('email', 150)->nullable();
            $table->string('address')->nullable();
            $table->text('remarks')->nullable();
            $table->timestamps();
            $table->index('seller_id');
        });

        // ── Notes ────────────────────────────────────────────────────
        Schema::create('notes', function (Blueprint $table) {
            $table->id();
            $table->foreignId('seller_id')->constrained('users')->onDelete('cascade');
            $table->text('note');
            $table->date('reminder_date')->nullable();
            $table->string('order_code', 50)->nullable();
            $table->timestamps();
            $table->index('seller_id');
        });

        // ── Stores ───────────────────────────────────────────────────
        Schema::create('stores', function (Blueprint $table) {
            $table->id();
            $table->foreignId('seller_id')->constrained('users')->onDelete('cascade');
            $table->string('store_name');
            $table->string('contact_first_name')->nullable();
            $table->string('contact_last_name')->nullable();
            $table->string('email', 150)->nullable();
            $table->string('mobile', 20)->nullable();
            $table->string('return_address')->nullable();
            $table->string('status', 20)->default('Active');
            $table->string('start_order_number', 30)->nullable();
            $table->string('logo')->nullable();
            $table->timestamps();
            $table->index('seller_id');
        });

        // ── Store Sub-Users ──────────────────────────────────────────
        Schema::create('store_users', function (Blueprint $table) {
            $table->id();
            $table->foreignId('seller_id')->constrained('users')->onDelete('cascade');
            $table->string('username', 60)->unique();
            $table->string('first_name')->nullable();
            $table->string('last_name')->nullable();
            $table->string('email', 150)->nullable();
            $table->string('password');
            $table->string('role', 20)->default('USER');   // ADMIN | USER
            $table->string('status', 20)->default('Active');
            $table->json('store_ids')->nullable();          // assigned store IDs
            $table->timestamps();
            $table->index('seller_id');
        });

        // ── SMS Configurations ────────────────────────────────────────
        Schema::create('sms_configs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('seller_id')->constrained('users')->onDelete('cascade');
            $table->unsignedBigInteger('store_id')->nullable();
            $table->string('status_code', 60);
            $table->text('content');
            $table->string('status', 20)->default('Active');
            $table->timestamps();
            $table->index('seller_id');
        });

        // ── Waybill Ranges ────────────────────────────────────────────
        Schema::create('waybill_ranges', function (Blueprint $table) {
            $table->id();
            $table->foreignId('seller_id')->constrained('users')->onDelete('cascade');
            $table->unsignedBigInteger('store_id')->nullable();
            $table->string('deliver_company');
            $table->string('waybill_start', 30);
            $table->string('waybill_end', 30);
            $table->string('status', 20)->default('Active');
            $table->timestamps();
            $table->index('seller_id');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('waybill_ranges');
        Schema::dropIfExists('sms_configs');
        Schema::dropIfExists('store_users');
        Schema::dropIfExists('stores');
        Schema::dropIfExists('notes');
        Schema::dropIfExists('contacts');
    }
};
