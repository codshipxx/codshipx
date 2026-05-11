<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class BroadcastNotification extends Model
{
    protected $fillable = ['created_by', 'title', 'message', 'type', 'audience', 'target_user_id', 'expires_at'];

    protected $casts = ['expires_at' => 'datetime'];

    public function reads()
    {
        return $this->hasMany(NotificationRead::class, 'notification_id');
    }

    public function isReadBy(int $userId): bool
    {
        return $this->reads()->where('user_id', $userId)->exists();
    }

    public function scopeActive($query)
    {
        return $query->where(function ($q) {
            $q->whereNull('expires_at')->orWhere('expires_at', '>', now());
        });
    }
}
