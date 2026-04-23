<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class SellerScore extends Model
{
    protected $fillable = [
        'user_id', 'total_orders', 'delivered_orders',
        'returned_orders', 'failed_orders', 'fake_orders',
        'delivery_rate', 'return_rate', 'score', 'rating',
        'last_calculated_at',
    ];

    protected $casts = [
        'delivery_rate'       => 'decimal:2',
        'return_rate'         => 'decimal:2',
        'score'               => 'decimal:2',
        'last_calculated_at'  => 'datetime',
    ];

    public function user()
    {
        return $this->belongsTo(User::class);
    }
}
