<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class VerifiedDirectory extends Model
{
    protected $table = 'verified_directory';

    protected $fillable = [
        'user_id', 'display_name', 'category', 'contact_number',
        'website_url', 'description', 'logo', 'is_visible', 'sort_order',
    ];

    protected $casts = [
        'is_visible' => 'boolean',
    ];

    public function user()
    {
        return $this->belongsTo(User::class);
    }

    public function scopeVisible($query)
    {
        return $query->where('is_visible', true)->orderBy('sort_order');
    }
}
