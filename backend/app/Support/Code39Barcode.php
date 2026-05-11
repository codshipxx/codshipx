<?php

namespace App\Support;

class Code39Barcode
{
    /**
     * Code39 patterns: n=narrow, w=wide. Starts with bar and alternates bar/space.
     */
    private const MAP = [
        '0' => 'nnnwwnwnn', '1' => 'wnnwnnnnw', '2' => 'nnwwnnnnw', '3' => 'wnwwnnnnn',
        '4' => 'nnnwwnnnw', '5' => 'wnnwwnnnn', '6' => 'nnwwwnnnn', '7' => 'nnnwnnwnw',
        '8' => 'wnnwnnwnn', '9' => 'nnwwnnwnn', 'A' => 'wnnnnwnnw', 'B' => 'nnwnnwnnw',
        'C' => 'wnwnnwnnn', 'D' => 'nnnnwwnnw', 'E' => 'wnnnwwnnn', 'F' => 'nnwnwwnnn',
        'G' => 'nnnnnwwnw', 'H' => 'wnnnnwwnn', 'I' => 'nnwnnwwnn', 'J' => 'nnnnwwwnn',
        'K' => 'wnnnnnnww', 'L' => 'nnwnnnnww', 'M' => 'wnwnnnnwn', 'N' => 'nnnnwnnww',
        'O' => 'wnnnwnnwn', 'P' => 'nnwnwnnwn', 'Q' => 'nnnnnnwww', 'R' => 'wnnnnnwwn',
        'S' => 'nnwnnnwwn', 'T' => 'nnnnwnwwn', 'U' => 'wwnnnnnnw', 'V' => 'nwwnnnnnw',
        'W' => 'wwwnnnnnn', 'X' => 'nwnnwnnnw', 'Y' => 'wwnnwnnnn', 'Z' => 'nwwnwnnnn',
        '-' => 'nwnnnnwnw', '.' => 'wwnnnnwnn', ' ' => 'nwwnnnwnn', '$' => 'nwnwnwnnn',
        '/' => 'nwnwnnnwn', '+' => 'nwnnnwnwn', '%' => 'nnnwnwnwn', '*' => 'nwnnwnwnn',
    ];

    public static function asDataUri(string $value, int $height = 30): string
    {
        $svg = self::svg($value, $height);
        return 'data:image/svg+xml;base64,' . base64_encode($svg);
    }

    public static function svg(string $value, int $height = 30): string
    {
        $normalized = self::normalize($value);
        $encoded = '*' . $normalized . '*';

        // Slightly wider bars and explicit quiet zones improve scanner reliability on thermal prints.
        // Tuned for DomPDF at 96 dpi / 100 mm label (≈378 px container).
        // 12 chars × 28 px/char + 2×8 quiet = 352 px < 378 px → SVG scales UP to 1.07×.
        // After scaling: narrow ≈ 2.1 px, wide ≈ 5.4 px, ratio 1:2.5 — reliably scannable.
        $narrow = 2;
        $wide = 5;
        $gap = 1;
        $quietZone = 8;

        $x = $quietZone;
        $rects = [];

        foreach (str_split($encoded) as $char) {
            $pattern = self::MAP[$char] ?? self::MAP['-'];

            for ($i = 0; $i < 9; $i++) {
                $isBar = $i % 2 === 0;
                $w = $pattern[$i] === 'w' ? $wide : $narrow;

                if ($isBar) {
                    $rects[] = '<rect x="' . $x . '" y="0" width="' . $w . '" height="' . $height . '" fill="#000" />';
                }

                $x += $w;
            }

            $x += $gap;
        }

        $width = max($x + $quietZone, 1);

        return '<svg xmlns="http://www.w3.org/2000/svg" width="' . $width . '" height="' . $height . '" viewBox="0 0 ' . $width . ' ' . $height . '" preserveAspectRatio="xMidYMid meet" shape-rendering="crispEdges">'
            . implode('', $rects)
            . '</svg>';
    }

    public static function normalizeForCode39(string $value): string
    {
        return self::normalize($value);
    }

    private static function toAsciiDigits(string $value): string
    {
        // Normalize common unicode digit sets to ASCII digits.
        $maps = [
            ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'], // ASCII passthrough
            ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'], // Arabic-Indic
            ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'], // Extended Arabic-Indic
            ['０', '１', '２', '３', '４', '５', '６', '７', '８', '９'], // Fullwidth
        ];

        $result = $value;
        $from = [];
        $to = [];

        foreach (array_slice($maps, 1) as $digitSet) {
            foreach ($digitSet as $idx => $glyph) {
                $from[] = $glyph;
                $to[] = (string) $idx;
            }
        }

        // Normalize a few common unicode dash variants to standard hyphen.
        $from = array_merge($from, ['–', '—', '−', '‑']);
        $to = array_merge($to, ['-', '-', '-', '-']);

        return str_replace($from, $to, $result);
    }

    private static function normalize(string $value): string
    {
        $value = self::toAsciiDigits($value);
        // Remove zero-width/invisible characters that can appear in copied IDs.
        $value = preg_replace('/[\x{200B}-\x{200D}\x{FEFF}\x{2060}]/u', '', $value) ?? $value;

        $upper = strtoupper(trim($value));
        if ($upper === '') {
            return 'UNKNOWN';
        }

        // PHP casts numeric array keys like '0'..'9' to integers. Convert keys back to
        // strings so strict character comparison works for digit characters.
        $allowed = array_map('strval', array_keys(self::MAP));
        $allowed = array_values(array_diff($allowed, ['*']));

        $chars = str_split($upper);
        $normalized = '';
        foreach ($chars as $char) {
            $normalized .= in_array($char, $allowed, true) ? $char : '-';
        }

        return $normalized;
    }
}
