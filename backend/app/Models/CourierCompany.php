<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

class CourierCompany extends Model
{
    protected $fillable = [
        'name',
        'is_active',
        'sort_order',
    ];

    protected $casts = [
        'is_active' => 'boolean',
    ];

    public const DEFAULT_NAMES = [
        'Koombiyo Delivery', 'EzBiz', 'Domex Courier', 'Citypack Courier',
        'Parcel.lk Courier', 'GTV Express', 'Caylonex courier service',
        'TransExpress Lanka', 'Royal Express', 'Fardar Express Domestic (PVT) LTD',
        'SL Post Courier', 'Pronto Lanka (Pvt) Ltd', 'Curtis Lanka Courier Services (Pvt) Ltd',
        'Prompt Xpress', 'Caylonex.lk', 'Personal Deliver', 'Ceylon Express',
        'MK Xpress', 'Fardar Express Domestic (PVT) LTD - New Api',
    ];

    public static function ensureTableReady(): void
    {
        if (!Schema::hasTable('courier_companies')) {
            Schema::create('courier_companies', function (Blueprint $table) {
                $table->id();
                $table->string('name', 255)->unique();
                $table->boolean('is_active')->default(true);
                $table->unsignedInteger('sort_order')->default(0);
                $table->timestamps();
            });
        }
    }

    public static function legacyNames(): array
    {
        $sources = [
            ['table' => 'seller_courier_accounts', 'column' => 'courier_name'],
            ['table' => 'waybill_ranges', 'column' => 'deliver_company'],
            ['table' => 'orders', 'column' => 'deliver_id'],
            ['table' => 'orders', 'column' => 'deliver_name'],
            ['table' => 'orders', 'column' => 'courier_name'],
        ];

        $names = [];
        foreach ($sources as $source) {
            if (!Schema::hasTable($source['table']) || !Schema::hasColumn($source['table'], $source['column'])) {
                continue;
            }

            $values = DB::table($source['table'])
                ->whereNotNull($source['column'])
                ->pluck($source['column'])
                ->all();

            foreach ($values as $value) {
                $value = trim((string) $value);
                if ($value !== '') {
                    $names[] = $value;
                }
            }
        }

        $names = array_values(array_unique(array_merge(self::DEFAULT_NAMES, $names)));
        natcasesort($names);

        return array_values($names);
    }

    public static function ensureSeeded(): void
    {
        static::ensureTableReady();

        $existing = static::query()->pluck('name')->map(fn ($name) => trim((string) $name))->filter()->all();
        $names = self::legacyNames();
        $missing = array_values(array_diff($names, $existing));

        foreach ($missing as $index => $name) {
            static::query()->create([
                'name' => $name,
                'is_active' => true,
                'sort_order' => (int) (static::query()->max('sort_order') ?? 0) + $index + 1,
            ]);
        }
    }

    public static function activeNames(): array
    {
        static::ensureSeeded();

        return static::query()
            ->where('is_active', true)
            ->orderBy('sort_order')
            ->orderBy('name')
            ->pluck('name')
            ->all();
    }

    public static function renameReferences(string $from, string $to): void
    {
        $from = trim($from);
        $to = trim($to);

        if ($from === '' || $to === '' || $from === $to) {
            return;
        }

        $updates = [
            ['table' => 'seller_courier_accounts', 'column' => 'courier_name'],
            ['table' => 'waybill_ranges', 'column' => 'deliver_company'],
            ['table' => 'orders', 'column' => 'deliver_id'],
            ['table' => 'orders', 'column' => 'deliver_name'],
            ['table' => 'orders', 'column' => 'courier_name'],
        ];

        foreach ($updates as $update) {
            if (!Schema::hasTable($update['table']) || !Schema::hasColumn($update['table'], $update['column'])) {
                continue;
            }

            DB::table($update['table'])
                ->where($update['column'], $from)
                ->update([$update['column'] => $to]);
        }
    }
}
