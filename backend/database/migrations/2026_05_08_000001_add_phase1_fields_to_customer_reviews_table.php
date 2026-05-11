<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        if (!Schema::hasTable('customer_reviews')) {
            return;
        }

        Schema::table('customer_reviews', function (Blueprint $table) {
            if (!Schema::hasColumn('customer_reviews', 'complaint_type')) {
                $table->string('complaint_type', 50)->nullable()->after('type');
            }

            if (!Schema::hasColumn('customer_reviews', 'evidence_live_photo_path')) {
                $table->string('evidence_live_photo_path')->nullable()->after('message');
            }

            if (!Schema::hasColumn('customer_reviews', 'evidence_gallery_photo_path')) {
                $table->string('evidence_gallery_photo_path')->nullable()->after('evidence_live_photo_path');
            }
        });
    }

    public function down(): void
    {
        if (!Schema::hasTable('customer_reviews')) {
            return;
        }

        Schema::table('customer_reviews', function (Blueprint $table) {
            $drop = [];
            if (Schema::hasColumn('customer_reviews', 'complaint_type')) {
                $drop[] = 'complaint_type';
            }
            if (Schema::hasColumn('customer_reviews', 'evidence_live_photo_path')) {
                $drop[] = 'evidence_live_photo_path';
            }
            if (Schema::hasColumn('customer_reviews', 'evidence_gallery_photo_path')) {
                $drop[] = 'evidence_gallery_photo_path';
            }
            if (!empty($drop)) {
                $table->dropColumn($drop);
            }
        });
    }
};
