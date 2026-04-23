<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;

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

        // Direct absolute path — no Storage disk abstraction
        $absolutePath = storage_path('app/private/' . $path);
        abort_unless(file_exists($absolutePath), 404);

        $mimeType = $this->guessMime($path);

        return response(file_get_contents($absolutePath), 200, [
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
