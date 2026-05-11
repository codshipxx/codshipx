<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::table('broadcast_notifications', function (Blueprint $table) {
            $table->enum('audience', ['seller', 'admin', 'all'])
                ->default('seller')
                ->after('type');
        });

        DB::table('broadcast_notifications')
            ->whereNull('audience')
            ->update(['audience' => 'seller']);
    }

    public function down(): void
    {
        Schema::table('broadcast_notifications', function (Blueprint $table) {
            $table->dropColumn('audience');
        });
    }
};
