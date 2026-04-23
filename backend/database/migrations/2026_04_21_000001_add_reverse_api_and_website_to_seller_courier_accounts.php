<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('seller_courier_accounts', function (Blueprint $table) {
            $table->string('reverse_api_url')->nullable()->after('api_secret');
            $table->string('website_url')->nullable()->after('reverse_api_url');
        });
    }

    public function down(): void
    {
        Schema::table('seller_courier_accounts', function (Blueprint $table) {
            $table->dropColumn(['reverse_api_url', 'website_url']);
        });
    }
};
