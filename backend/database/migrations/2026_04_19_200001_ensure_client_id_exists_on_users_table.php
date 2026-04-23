<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (!Schema::hasColumn('users', 'client_id')) {
            Schema::table('users', function (Blueprint $table) {
                $table->string('client_id', 20)->nullable()->unique()->after('id');
            });
        }

        DB::statement(<<<'SQL'
            UPDATE users
            SET client_id = CONCAT('CX-', LPAD(id, 6, '0'))
            WHERE client_id IS NULL OR client_id = ''
        SQL);
    }

    public function down(): void
    {
        if (Schema::hasColumn('users', 'client_id')) {
            Schema::table('users', function (Blueprint $table) {
                $table->dropColumn('client_id');
            });
        }
    }
};