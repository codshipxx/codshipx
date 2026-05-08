<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::table('customers', function (Blueprint $table) {
            if (!Schema::hasColumn('customers', 'email')) {
                $table->string('email')->nullable()->after('mobile');
            }
            if (!Schema::hasColumn('customers', 'birthday')) {
                $table->date('birthday')->nullable()->after('email');
            }
            if (!Schema::hasColumn('customers', 'gender')) {
                $table->string('gender', 30)->nullable()->after('birthday');
            }
        });
    }

    public function down(): void
    {
        Schema::table('customers', function (Blueprint $table) {
            $drop = [];
            if (Schema::hasColumn('customers', 'gender')) {
                $drop[] = 'gender';
            }
            if (Schema::hasColumn('customers', 'birthday')) {
                $drop[] = 'birthday';
            }
            if (Schema::hasColumn('customers', 'email')) {
                $drop[] = 'email';
            }

            if (!empty($drop)) {
                $table->dropColumn($drop);
            }
        });
    }
};
