<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('seller_sms_gateways', function (Blueprint $table) {
            $table->id();
            $table->foreignId('seller_id')->unique()->constrained('users')->cascadeOnDelete();
            $table->string('driver', 30); // fitsms | vonage | textbelt | dialog | log
            $table->text('api_token')->nullable();
            $table->string('sender_id', 60)->nullable();
            $table->string('api_key', 255)->nullable();
            $table->string('api_secret', 255)->nullable();
            $table->boolean('is_active')->default(true);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('seller_sms_gateways');
    }
};
