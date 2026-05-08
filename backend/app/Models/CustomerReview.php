<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class CustomerReview extends Model
{
    protected $fillable = [
        'seller_id', 'cx_mobile', 'cx_name', 'type',
        'complaint_type', 'rating', 'message',
        'evidence_live_photo_path', 'evidence_gallery_photo_path',
        'status', 'admin_note', 'resolved_at',
    ];

    protected $casts = [
        'resolved_at' => 'datetime',
    ];

    public function seller()
    {
        return $this->belongsTo(User::class, 'seller_id');
    }

    public function customer()
    {
        return $this->belongsTo(Customer::class, 'cx_mobile', 'mobile');
    }
}
