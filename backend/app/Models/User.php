<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Support\Facades\Schema;
use Laravel\Sanctum\HasApiTokens;

class User extends Authenticatable
{
    use HasApiTokens, HasFactory, Notifiable, SoftDeletes;

    protected $fillable = [
        'client_id', 'name', 'mobile', 'email', 'password', 'role', 'status',
        'mobile_verified', 'mobile_verified_at', 'profile_photo',
        'business_name', 'address', 'city', 'district',
        'free_credits', 'terms_accepted', 'terms_accepted_at',
        'seller_approved_at', 'preferred_theme',
        'google_id', 'email_verified', 'email_verified_at',
    ];

    protected $appends = ['seller_is_approved', 'low_credit_threshold'];

    protected static function boot(): void
    {
        parent::boot();
        static::created(function ($user) {
            if (Schema::hasColumn('users', 'client_id') && !$user->client_id) {
                $user->updateQuietly(['client_id' => 'CX-' . str_pad($user->id, 6, '0', STR_PAD_LEFT)]);
            }
        });
    }

    protected $hidden = ['password', 'remember_token'];

    protected $casts = [
        'mobile_verified'     => 'boolean',
        'mobile_verified_at'  => 'datetime',
        'email_verified'      => 'boolean',
        'email_verified_at'   => 'datetime',
        'terms_accepted'      => 'boolean',
        'terms_accepted_at'   => 'datetime',
        'seller_approved_at'  => 'datetime',
        'password'            => 'hashed',
    ];

    // ── Relationships ───────────────────────────────────────────

    public function kyc()
    {
        return $this->hasOne(KycVerification::class);
    }

    public function kycVerification()
    {
        return $this->hasOne(KycVerification::class);
    }

    public function credit()
    {
        return $this->hasOne(Credit::class);
    }

    public function creditTransactions()
    {
        return $this->hasMany(CreditTransaction::class);
    }

    public function orders()
    {
        return $this->hasMany(Order::class, 'seller_id');
    }

    public function score()
    {
        return $this->hasOne(SellerScore::class);
    }

    public function badge()
    {
        return $this->hasOne(Badge::class);
    }

    public function directoryListing()
    {
        return $this->hasOne(VerifiedDirectory::class);
    }

    public function courierAccount()
    {
        return $this->hasOne(SellerCourierAccount::class);
    }

    public function smsGateway()
    {
        return $this->hasOne(\App\Models\SellerSmsGateway::class, 'seller_id');
    }

    // ── Helpers ─────────────────────────────────────────────────

    public function isAdmin(): bool
    {
        return $this->role === 'admin';
    }

    public function isSeller(): bool
    {
        return $this->role === 'seller';
    }

    public function isActive(): bool
    {
        return $this->status === 'active';
    }

    public function isSellerApproved(): bool
    {
        if ($this->role !== 'seller') {
            return true;
        }

        return !is_null($this->seller_approved_at) && (bool) $this->courierAccount?->is_active;
    }

    public function getCreditBalance(): int
    {
        return $this->credit?->balance ?? 0;
    }

    public function isKycApproved(): bool
    {
        return $this->kyc?->status === 'approved';
    }

    public function getSellerIsApprovedAttribute(): bool
    {
        return $this->isSellerApproved();
    }

    public function getLowCreditThresholdAttribute(): int
    {
        return (int) config('cod.low_credit_threshold', 10);
    }
}
