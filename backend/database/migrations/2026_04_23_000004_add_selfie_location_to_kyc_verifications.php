<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('kyc_verifications')) {
            Schema::table('kyc_verifications', function (Blueprint $table) {
                if (!Schema::hasColumn('kyc_verifications', 'selfie_latitude')) {
                    $table->decimal('selfie_latitude', 10, 7)->nullable()->after('selfie_photo');
                }
                if (!Schema::hasColumn('kyc_verifications', 'selfie_longitude')) {
                    $table->decimal('selfie_longitude', 10, 7)->nullable()->after('selfie_latitude');
                }
                if (!Schema::hasColumn('kyc_verifications', 'selfie_location_address')) {
                    $table->string('selfie_location_address')->nullable()->after('selfie_longitude');
                }
            });
        }
    }

    public function down(): void
    {
        Schema::table('kyc_verifications', function (Blueprint $table) {
            $table->dropColumn(['selfie_latitude', 'selfie_longitude', 'selfie_location_address']);
        });
    }
};
