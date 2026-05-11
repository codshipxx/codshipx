<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('courier_companies', function (Blueprint $table) {
            $table->id();
            $table->string('name', 255)->unique();
            $table->boolean('is_active')->default(true);
            $table->unsignedInteger('sort_order')->default(0);
            $table->timestamps();
        });

        $defaults = [
            'Koombiyo Delivery', 'EzBiz', 'Domex Courier', 'Citypack Courier',
            'Parcel.lk Courier', 'GTV Express', 'Caylonex courier service',
            'TransExpress Lanka', 'Royal Express', 'Fardar Express Domestic (PVT) LTD',
            'SL Post Courier', 'Pronto Lanka (Pvt) Ltd', 'Curtis Lanka Courier Services (Pvt) Ltd',
            'Prompt Xpress', 'Caylonex.lk', 'Personal Deliver', 'Ceylon Express',
            'MK Xpress', 'Fardar Express Domestic (PVT) LTD - New Api',
        ];

        $now = now();
        $rows = [];
        foreach ($defaults as $index => $name) {
            $rows[] = [
                'name' => $name,
                'is_active' => true,
                'sort_order' => $index + 1,
                'created_at' => $now,
                'updated_at' => $now,
            ];
        }

        DB::table('courier_companies')->insert($rows);
    }

    public function down(): void
    {
        Schema::dropIfExists('courier_companies');
    }
};