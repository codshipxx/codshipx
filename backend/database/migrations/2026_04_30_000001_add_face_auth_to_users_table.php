<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            if (!Schema::hasColumn('users', 'face_descriptor')) {
                $table->longText('face_descriptor')->nullable()->after('google_id');
            }
            if (!Schema::hasColumn('users', 'face_login_enabled')) {
                $table->boolean('face_login_enabled')->default(false)->after('face_descriptor');
            }
            if (!Schema::hasColumn('users', 'face_enrolled_at')) {
                $table->timestamp('face_enrolled_at')->nullable()->after('face_login_enabled');
            }
            if (!Schema::hasColumn('users', 'face_last_login_at')) {
                $table->timestamp('face_last_login_at')->nullable()->after('face_enrolled_at');
            }
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $dropColumns = [];

            if (Schema::hasColumn('users', 'face_last_login_at')) {
                $dropColumns[] = 'face_last_login_at';
            }
            if (Schema::hasColumn('users', 'face_enrolled_at')) {
                $dropColumns[] = 'face_enrolled_at';
            }
            if (Schema::hasColumn('users', 'face_login_enabled')) {
                $dropColumns[] = 'face_login_enabled';
            }
            if (Schema::hasColumn('users', 'face_descriptor')) {
                $dropColumns[] = 'face_descriptor';
            }

            if (!empty($dropColumns)) {
                $table->dropColumn($dropColumns);
            }
        });
    }
};
