<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::table('customers', function (Blueprint $table) {
            if (!Schema::hasColumn('customers', 'google_id')) {
                $table->string('google_id')->nullable()->unique()->after('mobile');
            }
            if (!Schema::hasColumn('customers', 'email_verified')) {
                $table->boolean('email_verified')->default(false)->after('email');
            }
            if (!Schema::hasColumn('customers', 'email_verified_at')) {
                $table->timestamp('email_verified_at')->nullable()->after('email_verified');
            }
        });
    }

    public function down(): void
    {
        Schema::table('customers', function (Blueprint $table) {
            $drop = [];
            if (Schema::hasColumn('customers', 'email_verified_at')) {
                $drop[] = 'email_verified_at';
            }
            if (Schema::hasColumn('customers', 'email_verified')) {
                $drop[] = 'email_verified';
            }
            if (Schema::hasColumn('customers', 'google_id')) {
                $drop[] = 'google_id';
            }

            if (!empty($drop)) {
                $table->dropColumn($drop);
            }
        });
    }
};
