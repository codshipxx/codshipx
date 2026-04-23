<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class SellerSmsGateway extends Model
{
    protected $fillable = [
        'seller_id', 'driver', 'api_token', 'sender_id',
        'api_key', 'api_secret', 'is_active',
    ];

    protected $hidden = ['api_token', 'api_key', 'api_secret'];

    protected $casts = ['is_active' => 'boolean'];

    public function seller()
    {
        return $this->belongsTo(User::class, 'seller_id');
    }
}
