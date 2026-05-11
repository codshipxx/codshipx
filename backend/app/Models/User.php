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
        'client_id', 'name', 'username', 'mobile', 'email', 'password', 'role', 'admin_role', 'seller_role', 'created_by_user_id', 'status',
        'mobile_verified', 'mobile_verified_at', 'profile_photo',
        'business_name', 'address', 'city', 'district',
        'free_credits', 'terms_accepted', 'terms_accepted_at',
        'seller_approved_at', 'preferred_theme',
        'google_id', 'email_verified', 'email_verified_at',
        'face_descriptor', 'face_login_enabled', 'face_enrolled_at', 'face_last_login_at',
    ];

    protected $appends = ['seller_is_approved', 'low_credit_threshold'];

    protected static function boot(): void
    {
        parent::boot();
        static::created(function ($user) {
            if (Schema::hasColumn('users', 'client_id') && !$user->client_id) {
                $user->updateQuietly(['client_id' => static::generateClientId($user->id)]);
            }
        });
    }

    private static function generateClientId(int $seed): string
    {
        $start = $seed % 10000;

        for ($i = 0; $i < 10000; $i++) {
            $num = ($start + $i) % 10000;
            $candidate = 'CSX-' . str_pad((string) $num, 4, '0', STR_PAD_LEFT);

            if (!static::withTrashed()->where('client_id', $candidate)->exists()) {
                return $candidate;
            }
        }

        throw new \RuntimeException('No available CSX client IDs left in 4-digit range.');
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
        'face_login_enabled'  => 'boolean',
        'face_enrolled_at'    => 'datetime',
        'face_last_login_at'  => 'datetime',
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

    public function createdByUser()
    {
        return $this->belongsTo(User::class, 'created_by_user_id');
    }

    // ── Helpers ─────────────────────────────────────────────────

    public function isAdmin(?string $adminRole = null): bool
    {
        if ($this->role !== 'admin') {
            return false;
        }

        if ($adminRole === null) {
            return true;
        }

        return $this->admin_role === $adminRole;
    }

    public function isSeller(?string $sellerRole = null): bool
    {
        if ($this->role !== 'seller') {
            return false;
        }

        if ($sellerRole === null) {
            return true;
        }

        return $this->seller_role === $sellerRole;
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

    public function getAdminRoleAttribute($value): ?string
    {
        if (($this->attributes['role'] ?? null) !== 'admin') {
            return null;
        }

        return $value ?: 'super_admin';
    }

    public function getSellerRoleAttribute($value): ?string
    {
        if (($this->attributes['role'] ?? null) !== 'seller') {
            return null;
        }

        return $value ?: 'seller_admin';
    }

    public function hasAdminPermission(string $permission): bool
    {
        if (!$this->isAdmin()) {
            return false;
        }

        $role = $this->admin_role ?: 'super_admin';
        $permissions = (array) config("admin_roles.permissions.{$role}", []);

        return in_array('*', $permissions, true) || in_array($permission, $permissions, true);
    }

    public function hasSellerPermission(string $permission): bool
    {
        if (!$this->isSeller()) {
            return false;
        }

        $role = $this->seller_role ?: 'seller_admin';
        $permissions = (array) config("seller_roles.permissions.{$role}", []);

        return in_array('*', $permissions, true) || in_array($permission, $permissions, true);
    }
}
