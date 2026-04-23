<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Customer extends Model
{
    protected $fillable = [
        'mobile', 'name', 'address', 'city', 'district',
        'total_orders', 'returned_orders', 'delivered_orders',
        'is_blacklisted', 'blacklist_reason', 'mobile_verified',
    ];

    protected $casts = [
        'is_blacklisted'   => 'boolean',
        'mobile_verified'  => 'boolean',
    ];

    public function getReturnRateAttribute(): float
    {
        if ($this->total_orders === 0) return 0.0;
        return round(($this->returned_orders / $this->total_orders) * 100, 1);
    }

    public function getDeliveryRateAttribute(): float
    {
        if ($this->total_orders === 0) return 0.0;
        return round(($this->delivered_orders / $this->total_orders) * 100, 1);
    }
}
