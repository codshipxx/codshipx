<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class CourierWebhookEvent extends Model
{
    protected $fillable = [
        'order_id',
        'waybill_number',
        'raw_status',
        'mapped_status',
        'mapped_extended_status',
        'decision',
        'note',
        'payload',
        'headers',
        'received_at',
    ];

    protected $casts = [
        'payload' => 'array',
        'headers' => 'array',
        'received_at' => 'datetime',
    ];

    public function order()
    {
        return $this->belongsTo(Order::class);
    }
}
