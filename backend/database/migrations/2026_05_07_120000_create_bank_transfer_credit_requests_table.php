<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('bank_transfer_credit_requests', function (Blueprint $table) {
            $table->id();
            $table->foreignId('seller_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('package_id')->nullable()->constrained('credit_packages')->nullOnDelete();
            $table->enum('status', ['pending', 'approved', 'rejected'])->default('pending');
            $table->string('slip_path', 255);
            $table->text('seller_note')->nullable();
            $table->text('admin_note')->nullable();
            $table->foreignId('reviewed_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamp('reviewed_at')->nullable();

            $table->decimal('requested_price', 12, 2)->default(0);
            $table->string('requested_package_name', 120)->nullable();
            $table->unsignedInteger('requested_credits')->default(0);
            $table->unsignedInteger('requested_bonus_credits')->default(0);
            $table->unsignedInteger('requested_total_credits')->default(0);
            $table->unsignedInteger('approved_credits')->nullable();

            $table->timestamps();

            $table->index(['seller_id', 'status']);
            $table->index(['status', 'created_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('bank_transfer_credit_requests');
    }
};
