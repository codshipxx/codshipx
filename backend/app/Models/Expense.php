<?php
namespace App\Models;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Expense extends Model
{
    protected $fillable = ['seller_id', 'category', 'expense_date', 'amount', 'description'];
    protected $casts = ['expense_date' => 'date:Y-m-d', 'amount' => 'float'];
    public function seller(): BelongsTo { return $this->belongsTo(User::class, 'seller_id'); }
}
