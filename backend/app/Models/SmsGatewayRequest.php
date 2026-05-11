<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class SmsGatewayRequest extends Model
{
    protected $fillable = [
        'seller_id',
        'status',
        'requested_driver',
        'sender_id',
        'contact_phone',
        'notes',
        'admin_notes',
        'reviewed_by',
        'reviewed_at',
    ];

    protected $casts = [
        'reviewed_at' => 'datetime',
    ];

    public function seller()
    {
        return $this->belongsTo(User::class, 'seller_id');
    }

    public function reviewer()
    {
        return $this->belongsTo(User::class, 'reviewed_by');
    }
}
