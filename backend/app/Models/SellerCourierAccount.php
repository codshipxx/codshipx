<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class SellerCourierAccount extends Model
{
    protected $fillable = [
        'user_id',
        'courier_name',
        'client_id',
        'api_key',
        'api_secret',
        'reverse_api_url',
        'website_url',
        'is_active',
        'approved_by',
        'approved_at',
    ];

    protected $hidden = [
        'client_id',
        'api_key',
        'api_secret',
    ];

    protected $appends = [
        'masked_client_id',
        'masked_api_key',
        'has_api_secret',
    ];

    protected $casts = [
        'is_active' => 'boolean',
        'approved_at' => 'datetime',
        'client_id' => 'encrypted',
        'api_key' => 'encrypted',
        'api_secret' => 'encrypted',
    ];

    public function user()
    {
        return $this->belongsTo(User::class);
    }

    public function approver()
    {
        return $this->belongsTo(User::class, 'approved_by');
    }

    public function getMaskedClientIdAttribute(): ?string
    {
        return $this->maskSecret($this->client_id, 3);
    }

    public function getMaskedApiKeyAttribute(): ?string
    {
        return $this->maskSecret($this->api_key, 4);
    }

    public function getHasApiSecretAttribute(): bool
    {
        return !empty($this->api_secret);
    }

    private function maskSecret(?string $value, int $visibleTail = 4): ?string
    {
        if (!$value) {
            return null;
        }

        $length = strlen($value);

        if ($length <= $visibleTail) {
            return str_repeat('*', $length);
        }

        return str_repeat('*', max(0, $length - $visibleTail)) . substr($value, -$visibleTail);
    }
}