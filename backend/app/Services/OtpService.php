<?php

namespace App\Services;

use App\Models\OtpVerification;
use Illuminate\Support\Facades\Log;

class OtpService
{
    /**
     * Generate and send OTP to mobile or email.
     */
    public function sendOtp(string $target, string $purpose = 'registration'): string
    {
        OtpVerification::where('mobile', $target)
            ->where('purpose', $purpose)
            ->where('used', false)
            ->update(['used' => true]);

        $otp = str_pad(random_int(0, 999999), 6, '0', STR_PAD_LEFT);

        OtpVerification::create([
            'mobile'     => $target,
            'otp'        => bcrypt($otp),
            'purpose'    => $purpose,
            'expires_at' => now()->addMinutes(config('cod.otp_expiry_minutes', 10)),
        ]);

        $message = "Your COD Platform OTP is: {$otp}. Valid for " . config('cod.otp_expiry_minutes', 10) . " minutes. Do not share.";

        // Send via email if target looks like an email, else SMS
        if (filter_var($target, FILTER_VALIDATE_EMAIL)) {
            $this->dispatchEmail($target, $otp);
        } else {
            try {
                app(\App\Services\SmsService::class)->sendPlatform($target, $message);
            } catch (\Throwable $e) {
                Log::error("OTP SMS send failed: " . $e->getMessage());
            }
        }

        return $otp;
    }

    /**
     * Verify OTP submitted by user.
     */
    public function verifyOtp(string $target, string $otp, string $purpose = 'registration'): bool
    {
        $record = OtpVerification::where('mobile', $target)
            ->where('purpose', $purpose)
            ->where('used', false)
            ->where('expires_at', '>', now())
            ->latest()
            ->first();

        if (!$record) return false;

        $record->increment('attempts');

        if ($record->attempts > 5) {
            $record->update(['used' => true]);
            return false;
        }

        if (!password_verify($otp, $record->otp)) {
            return false;
        }

        $record->update(['used' => true]);
        return true;
    }

    private function dispatchEmail(string $email, string $otp): void
    {
        try {
            \Illuminate\Support\Facades\Mail::raw(
                "Your CODShipX email verification OTP is: {$otp}\n\nValid for " . config('cod.otp_expiry_minutes', 10) . " minutes. Do not share this code.",
                function ($m) use ($email) {
                    $m->to($email)->subject('CODShipX Email Verification OTP');
                }
            );
        } catch (\Throwable $e) {
            Log::error("OTP email send failed: " . $e->getMessage());
        }
    }
}
