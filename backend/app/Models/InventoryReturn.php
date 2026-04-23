<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class InventoryReturn extends Model
{
    protected $table = 'inventory_returns';

    protected $fillable = [
        'seller_id', 'order_id', 'waybill_id', 'item_code',
        'item_name', 'quantity', 'returned_date', 'type', 'note',
    ];

    protected $casts = [
        'returned_date' => 'date:Y-m-d',
        'quantity'      => 'integer',
    ];

    public function seller(): BelongsTo
    {
        return $this->belongsTo(User::class, 'seller_id');
    }

    public function order(): BelongsTo
    {
        return $this->belongsTo(Order::class);
    }
}
