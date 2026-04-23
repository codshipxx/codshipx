<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->string('client_id', 20)->nullable()->unique()->after('id');
        });

        // Backfill existing users
        DB::statement("
            UPDATE users
            SET client_id = CONCAT('CX-', LPAD(id, 6, '0'))
            WHERE client_id IS NULL
        ");
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn('client_id');
        });
    }
};
