<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\PlatformSetting;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class SettingsController extends Controller
{
    private function defaults(): array
    {
        return [
            'platform_name'        => 'DeliverLK',
            'platform_tagline'     => 'Sri Lanka\'s Premier Delivery Platform',
            'support_email'        => 'support@deliverlk.com',
            'support_phone'        => '+94 77 000 0000',
            'default_credit_amount'=> 0,
            'credit_per_order'     => 1,
            'max_cod_amount'       => 50000,
            'delivery_regions'     => 'All Sri Lanka',
            'couriers'             => [
                'Koombiyo Delivery','EzBiz','Domex Courier','Citypack Courier',
                'Parcel.lk Courier','GTV Express','Caylonex courier service',
                'TransExpress Lanka','Royal Express','Fardar Express Domestic (PVT) LTD',
                'SL Post Courier','Pronto Lanka (Pvt) Ltd','Prompt Xpress','MK Xpress',
            ],
            'maintenance_mode'     => false,
            'allow_registrations'  => true,
            'kyc_required'         => true,
        ];
    }

    public function index(): JsonResponse
    {
        $settings = PlatformSetting::getAll($this->defaults());
        return response()->json($settings);
    }

    public function update(Request $request): JsonResponse
    {
        $existing = PlatformSetting::getAll($this->defaults());
        $merged   = array_merge($existing, $request->all());
        PlatformSetting::setMany($merged);
        return response()->json(['message' => 'Settings saved.', 'settings' => $merged]);
    }

    public function resetDefaults(): JsonResponse
    {
        PlatformSetting::query()->delete();
        return response()->json(['message' => 'Settings reset to defaults.', 'settings' => $this->defaults()]);
    }
}
