<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            if (!Schema::hasColumn('users', 'username')) {
                $table->string('username', 60)->nullable()->unique()->after('name');
            }

            if (!Schema::hasColumn('users', 'admin_role')) {
                $table->string('admin_role', 40)->nullable()->after('role');
            }

            if (!Schema::hasColumn('users', 'seller_role')) {
                $table->string('seller_role', 40)->nullable()->after('admin_role');
            }

            if (!Schema::hasColumn('users', 'created_by_user_id')) {
                $table->unsignedBigInteger('created_by_user_id')->nullable()->after('seller_role');
                $table->index('created_by_user_id');
            }
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            if (Schema::hasColumn('users', 'created_by_user_id')) {
                $table->dropIndex(['created_by_user_id']);
                $table->dropColumn('created_by_user_id');
            }

            if (Schema::hasColumn('users', 'seller_role')) {
                $table->dropColumn('seller_role');
            }

            if (Schema::hasColumn('users', 'admin_role')) {
                $table->dropColumn('admin_role');
            }

            if (Schema::hasColumn('users', 'username')) {
                $table->dropUnique(['username']);
                $table->dropColumn('username');
            }
        });
    }
};
