<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::table('kyc_verifications', function (Blueprint $table) {
            if (!Schema::hasColumn('kyc_verifications', 'product_category')) {
                $table->string('product_category', 100)->nullable()->after('business_name');
            }
            if (!Schema::hasColumn('kyc_verifications', 'products_selling')) {
                $table->text('products_selling')->nullable()->after('product_category');
            }
        });
    }

    public function down(): void
    {
        Schema::table('kyc_verifications', function (Blueprint $table) {
            $table->dropColumn(['product_category', 'products_selling']);
        });
    }
};
