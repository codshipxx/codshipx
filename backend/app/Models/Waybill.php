<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Waybill extends Model
{
    protected $fillable = [
        'order_id', 'waybill_number', 'pdf_path',
        'barcode', 'courier_response', 'generated_at',
    ];

    protected $casts = [
        'generated_at'    => 'datetime',
        'courier_response' => 'array',
    ];

    public function order()
    {
        return $this->belongsTo(Order::class);
    }
}
