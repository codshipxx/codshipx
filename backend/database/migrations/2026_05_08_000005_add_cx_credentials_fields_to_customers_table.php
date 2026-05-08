<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::table('customers', function (Blueprint $table) {
            if (!Schema::hasColumn('customers', 'username')) {
                $table->string('username', 60)->nullable()->unique()->after('mobile');
            }
            if (!Schema::hasColumn('customers', 'password')) {
                $table->string('password')->nullable()->after('username');
            }
            if (!Schema::hasColumn('customers', 'profile_completed')) {
                $table->boolean('profile_completed')->default(false)->after('gender');
            }
        });
    }

    public function down(): void
    {
        Schema::table('customers', function (Blueprint $table) {
            $drop = [];
            if (Schema::hasColumn('customers', 'profile_completed')) {
                $drop[] = 'profile_completed';
            }
            if (Schema::hasColumn('customers', 'password')) {
                $drop[] = 'password';
            }
            if (Schema::hasColumn('customers', 'username')) {
                $drop[] = 'username';
            }

            if (!empty($drop)) {
                $table->dropColumn($drop);
            }
        });
    }
};
