<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class CreditTransaction extends Model
{
    protected $fillable = [
        'user_id', 'amount', 'type', 'reference',
        'note', 'performed_by', 'balance_before', 'balance_after', 'expires_at', 'remaining',
    ];

    protected $casts = [
        'expires_at' => 'datetime',
        'remaining'  => 'integer',
    ];

    public function isExpired(): bool
    {
        return $this->expires_at && $this->expires_at->isPast();
    }

    public function user()
    {
        return $this->belongsTo(User::class);
    }

    public function performedBy()
    {
        return $this->belongsTo(User::class, 'performed_by');
    }
}
