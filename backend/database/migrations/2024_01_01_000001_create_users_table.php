<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('users', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->string('mobile', 15)->unique();
            $table->string('email')->nullable()->unique();
            $table->string('password');
            $table->enum('role', ['seller', 'admin'])->default('seller');
            $table->enum('status', ['active', 'suspended', 'banned'])->default('active');
            $table->boolean('mobile_verified')->default(false);
            $table->timestamp('mobile_verified_at')->nullable();
            $table->string('profile_photo')->nullable();
            $table->string('business_name')->nullable();
            $table->string('address')->nullable();
            $table->string('city')->nullable();
            $table->string('district')->nullable();
            $table->integer('free_credits')->default(0);
            $table->boolean('terms_accepted')->default(false);
            $table->timestamp('terms_accepted_at')->nullable();
            $table->rememberToken();
            $table->timestamps();
            $table->softDeletes();

            $table->index(['role', 'status']);
            $table->index('mobile');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('users');
    }
};
