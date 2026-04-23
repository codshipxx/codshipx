<?php
namespace App\Models;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class MarketingExpense extends Model
{
    protected $fillable = ['seller_id', 'product_id', 'expense_date', 'expenses_type', 'description', 'amount'];
    protected $casts = ['expense_date' => 'date:Y-m-d', 'amount' => 'float'];
    public function seller(): BelongsTo { return $this->belongsTo(User::class, 'seller_id'); }
    public function product(): BelongsTo { return $this->belongsTo(Product::class); }
}
