<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class CreditPackage extends Model
{
    protected $fillable = [
        'name', 'credits', 'price', 'bonus_credits',
        'description', 'is_active', 'is_popular',
        'expiry_days', 'sort_order',
    ];

    protected $casts = [
        'price'        => 'decimal:2',
        'is_active'    => 'boolean',
        'is_popular'   => 'boolean',
        'credits'      => 'integer',
        'bonus_credits'=> 'integer',
        'expiry_days'  => 'integer',
        'sort_order'   => 'integer',
    ];

    public function getPricePerCreditAttribute(): float
    {
        if (!$this->credits) return 0;
        return round($this->price / $this->credits, 2);
    }

    public function getTotalCreditsAttribute(): int
    {
        return $this->credits + $this->bonus_credits;
    }

    public function scopeActive($query)
    {
        return $query->where('is_active', true)->orderBy('sort_order')->orderBy('credits');
    }
}
