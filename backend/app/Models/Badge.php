<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Badge extends Model
{
    protected $fillable = ['user_id', 'level', 'order_milestone', 'level_achieved_at'];

    protected $casts = [
        'level_achieved_at' => 'datetime',
    ];

    // Badge thresholds
    public static array $thresholds = [
        'verified'   => 0,     // After KYC approval
        'trusted'    => 50,    // 50+ orders, score >= 70
        'top_seller' => 200,   // 200+ orders, score >= 80
        'elite'      => 500,   // 500+ orders, score >= 90
    ];

    public function user()
    {
        return $this->belongsTo(User::class);
    }
}
