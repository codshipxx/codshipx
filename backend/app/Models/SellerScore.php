<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class SellerScore extends Model
{
    protected $appends = ['total_score'];

    protected $fillable = [
        'user_id', 'total_orders', 'delivered_orders',
        'returned_orders', 'failed_orders', 'fake_orders',
        'delivery_rate', 'return_rate', 'score', 'total_score', 'rating',
        'last_calculated_at',
    ];

    protected $casts = [
        'delivery_rate'       => 'decimal:2',
        'return_rate'         => 'decimal:2',
        'score'               => 'decimal:2',
        'total_score'         => 'decimal:2',
        'last_calculated_at'  => 'datetime',
    ];

    public function user()
    {
        return $this->belongsTo(User::class);
    }

    public function getScoreAttribute($value): ?float
    {
        if ($value !== null) {
            return (float) $value;
        }

        $legacy = $this->attributes['total_score'] ?? null;
        return $legacy !== null ? (float) $legacy : null;
    }

    public function getTotalScoreAttribute(): ?float
    {
        $legacy = $this->attributes['total_score'] ?? null;
        if ($legacy !== null) {
            return (float) $legacy;
        }

        $score = $this->attributes['score'] ?? null;
        return $score !== null ? (float) $score : null;
    }
}
