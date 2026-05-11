<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

class KycDocumentController extends Controller
{
    public function show(Request $request, int $kycId, string $field)
    {
        $attribute = match ($field) {
            'id-front'     => 'id_photo_front',
            'id-back'      => 'id_photo_back',
            'selfie'       => 'selfie_photo',
            'business-doc' => 'business_reg_doc',
            default        => null,
        };

        abort_unless($attribute, 404);

        $kyc  = \App\Models\KycVerification::findOrFail($kycId);
        $path = $kyc->{$attribute};
        abort_unless($path, 404);

        $disk = Storage::disk('private');
        abort_unless($disk->exists($path), 404);

        $mimeType = $disk->mimeType($path) ?: $this->guessMime($path);

        return response($disk->get($path), 200, [
            'Content-Type'        => $mimeType,
            'Content-Disposition' => 'inline; filename="' . basename($path) . '"',
            'Cache-Control'       => 'private, max-age=300',
        ]);
    }

    private function guessMime(string $path): string
    {
        $ext = strtolower(pathinfo($path, PATHINFO_EXTENSION));
        return match($ext) {
            'jpg', 'jpeg' => 'image/jpeg',
            'png'         => 'image/png',
            'webp'        => 'image/webp',
            'gif'         => 'image/gif',
            'pdf'         => 'application/pdf',
            default       => 'application/octet-stream',
        };
    }
}
