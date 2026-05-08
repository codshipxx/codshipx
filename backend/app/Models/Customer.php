<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Storage;

class Customer extends Model
{
    protected $fillable = [
        'mobile', 'name', 'address', 'city', 'district',
        'email', 'birthday', 'gender', 'avatar_path',
        'username', 'password', 'profile_completed',
        'google_id', 'email_verified', 'email_verified_at',
        'total_orders', 'returned_orders', 'delivered_orders',
        'is_blacklisted', 'blacklist_reason', 'mobile_verified',
    ];

    protected $appends = [
        'avatar_url',
    ];

    protected $casts = [
        'is_blacklisted'   => 'boolean',
        'mobile_verified'  => 'boolean',
        'email_verified'   => 'boolean',
        'profile_completed'=> 'boolean',
        'birthday'         => 'date',
        'email_verified_at'=> 'datetime',
    ];

    public function sessions()
    {
        return $this->hasMany(CustomerSession::class);
    }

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

    public function getAvatarUrlAttribute(): ?string
    {
        if (!$this->avatar_path) {
            return null;
        }

        return Storage::disk('public')->url($this->avatar_path);
    }
}
