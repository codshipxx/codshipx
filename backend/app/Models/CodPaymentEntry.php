<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class CodPaymentEntry extends Model
{
    protected $fillable = [
        'seller_id',
        'order_id',
        'status',
        'payment_date',
        'delivered_by',
        'delivery_status',
        'courier_name',
        'waybill_number',
        'order_number',
        'customer_name',
        'parcel_amount',
        'delivery_fee',
        'return_fee',
        'cod_commission_fee_percent',
        'previous_credit_balance',
        'cod_commission_amount',
        'sub_pay_amount',
        'pay_amount',
        'source_type',
        'source_file',
        'meta',
    ];

    protected $casts = [
        'payment_date' => 'date:Y-m-d',
        'parcel_amount' => 'float',
        'delivery_fee' => 'float',
        'return_fee' => 'float',
        'cod_commission_fee_percent' => 'float',
        'previous_credit_balance' => 'float',
        'cod_commission_amount' => 'float',
        'sub_pay_amount' => 'float',
        'pay_amount' => 'float',
        'meta' => 'array',
    ];

    public function seller(): BelongsTo
    {
        return $this->belongsTo(User::class, 'seller_id');
    }

    public function order(): BelongsTo
    {
        return $this->belongsTo(Order::class, 'order_id');
    }
}
