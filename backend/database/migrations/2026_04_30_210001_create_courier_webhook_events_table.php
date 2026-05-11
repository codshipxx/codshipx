<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('courier_webhook_events')) {
            return;
        }

        Schema::create('courier_webhook_events', function (Blueprint $table) {
            $table->id();
            $table->foreignId('order_id')->nullable()->constrained()->nullOnDelete();
            $table->string('waybill_number', 100)->nullable();
            $table->string('raw_status', 120)->nullable();
            $table->string('mapped_status', 50)->nullable();
            $table->string('mapped_extended_status', 50)->nullable();
            $table->string('decision', 60)->default('received');
            $table->text('note')->nullable();
            $table->longText('payload')->nullable();
            $table->longText('headers')->nullable();
            $table->timestamp('received_at')->nullable();
            $table->timestamps();

            $table->index('order_id');
            $table->index('waybill_number');
            $table->index('decision');
            $table->index('created_at');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('courier_webhook_events');
    }
};
