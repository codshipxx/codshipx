<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Grn extends Model
{
    protected $fillable = [
        'seller_id', 'product_id', 'item_code', 'grn_code', 'grn_date',
        'selling_value', 'actual_value', 'quantity', 'description',
    ];

    protected $casts = [
        'grn_date'      => 'date:Y-m-d',
        'selling_value' => 'float',
        'actual_value'  => 'float',
        'quantity'      => 'integer',
    ];

    public function product(): BelongsTo
    {
        return $this->belongsTo(Product::class);
    }

    public function seller(): BelongsTo
    {
        return $this->belongsTo(User::class, 'seller_id');
    }
}
