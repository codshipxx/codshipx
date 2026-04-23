<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class KycVerification extends Model
{
    protected $table = 'kyc_verifications';

    protected $hidden = [
        'id_photo_front',
        'id_photo_back',
        'selfie_photo',
        'business_reg_doc',
    ];

    protected $fillable = [
        'user_id', 'id_type', 'id_number',
        'id_photo_front', 'id_photo_back', 'selfie_photo',
        'business_reg_doc', 'business_name',
        'selfie_latitude', 'selfie_longitude', 'selfie_location_address',
        'status', 'rejection_reason', 'reviewed_by', 'reviewed_at',
    ];

    protected $appends = [
        'id_photo_front_url',
        'id_photo_back_url',
        'selfie_photo_url',
        'business_reg_doc_url',
    ];

    protected $casts = [
        'reviewed_at' => 'datetime',
    ];

    public function user()
    {
        return $this->belongsTo(User::class)->withTrashed();
    }

    public function reviewer()
    {
        return $this->belongsTo(User::class, 'reviewed_by')->withTrashed();
    }

    public function isApproved(): bool
    {
        return $this->status === 'approved';
    }

    public function getIdPhotoFrontUrlAttribute(): ?string
    {
        return $this->kycDocUrl('id-front', $this->id_photo_front);
    }

    public function getIdPhotoBackUrlAttribute(): ?string
    {
        return $this->kycDocUrl('id-back', $this->id_photo_back);
    }

    public function getSelfiePhotoUrlAttribute(): ?string
    {
        return $this->kycDocUrl('selfie', $this->selfie_photo);
    }

    public function getBusinessRegDocUrlAttribute(): ?string
    {
        return $this->kycDocUrl('business-doc', $this->business_reg_doc);
    }

    private function kycDocUrl(string $field, ?string $path): ?string
    {
        if (!$path) return null;
        return config('app.url') . '/api/kyc/doc/' . $this->id . '/' . $field;
    }
}
