<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class BankTransferCreditRequest extends Model
{
    protected $fillable = [
        'seller_id',
        'package_id',
        'status',
        'slip_path',
        'seller_note',
        'admin_note',
        'reviewed_by',
        'reviewed_at',
        'requested_price',
        'requested_package_name',
        'requested_credits',
        'requested_bonus_credits',
        'requested_total_credits',
        'approved_credits',
    ];

    protected $casts = [
        'reviewed_at' => 'datetime',
        'requested_price' => 'decimal:2',
        'requested_credits' => 'integer',
        'requested_bonus_credits' => 'integer',
        'requested_total_credits' => 'integer',
        'approved_credits' => 'integer',
    ];

    public function seller()
    {
        return $this->belongsTo(User::class, 'seller_id');
    }

    public function package()
    {
        return $this->belongsTo(CreditPackage::class, 'package_id');
    }

    public function reviewer()
    {
        return $this->belongsTo(User::class, 'reviewed_by');
    }
}
