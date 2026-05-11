<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $table->string('courier_raw_status', 120)->nullable()->after('courier_name');
            $table->string('courier_raw_status_bucket', 120)->nullable()->after('courier_raw_status');
            $table->timestamp('courier_raw_status_at')->nullable()->after('courier_raw_status_bucket');

            $table->index(['seller_id', 'courier_raw_status_bucket'], 'orders_seller_raw_bucket_idx');
            $table->index(['seller_id', 'courier_raw_status_at'], 'orders_seller_raw_at_idx');
        });
    }

    public function down(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $table->dropIndex('orders_seller_raw_bucket_idx');
            $table->dropIndex('orders_seller_raw_at_idx');
            $table->dropColumn(['courier_raw_status', 'courier_raw_status_bucket', 'courier_raw_status_at']);
        });
    }
};
