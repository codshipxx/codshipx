<?php
namespace App\Models;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class GeneralPayment extends Model
{
    protected $fillable = ['seller_id', 'deliver_name', 'payment_date', 'amount', 'description'];
    protected $casts = ['payment_date' => 'date:Y-m-d', 'amount' => 'float'];
    public function seller(): BelongsTo { return $this->belongsTo(User::class, 'seller_id'); }
}
