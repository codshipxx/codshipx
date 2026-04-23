<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class Product extends Model
{
    use SoftDeletes;

    protected $fillable = [
        'seller_id', 'item_code', 'name', 'description',
        'quantity', 'selling_price', 'actual_price', 'active',
    ];

    protected $casts = [
        'selling_price' => 'decimal:2',
        'actual_price'  => 'decimal:2',
        'active'        => 'boolean',
    ];

    public function seller()
    {
        return $this->belongsTo(User::class, 'seller_id');
    }

    public function orderItems()
    {
        return $this->hasMany(OrderItem::class);
    }
}
