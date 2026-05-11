<?php
/**
 * One-shot waybill template patch script.
 * Upload to /home/captainc/app.codshipx.com/ and run: php patch_waybill.php
 * Delete after running.
 */

$fixes = [
    [
        'file'  => __DIR__ . '/resources/views/waybill.blade.php',
        'label' => 'waybill.blade.php',
    ],
    [
        'file'  => __DIR__ . '/resources/views/pdf/waybill.blade.php',
        'label' => 'pdf/waybill.blade.php',
    ],
];

// ── NEW @php block for waybill.blade.php ──────────────────────────────────────
$newWaybillBlock = <<<'BLADE'
@php
  // Direct barcode resolution — order->waybill_number IS the Fardar scannable ID.
  $waybillNumber = $waybill_number
    ?? $barcode_value
    ?? $order->waybill_number
    ?? $order->courier_waybill_id
    ?? ($waybill->waybill_number ?? null)
    ?? null;

  // Reject ONLY pure-placeholder values like "API--------" (API + only dashes).
  if (is_string($waybillNumber) && preg_match('/^api-+$/i', trim($waybillNumber)) && !preg_match('/[0-9]/', $waybillNumber)) {
    $waybillNumber = null;
  }

  // Fallback: try waybill->barcode column.
  if (!$waybillNumber && isset($waybill)) {
    $wb = $waybill->barcode ?? null;
    if (is_string($wb) && trim($wb) !== '' && !(preg_match('/^api-+$/i', trim($wb)) && !preg_match('/[0-9]/', $wb))) {
      $waybillNumber = trim($wb);
    }
  }

  $barcodeValue = \App\Support\Code39Barcode::normalizeForCode39((string) ($waybillNumber ?: 'UNKNOWN'));
  $barcodeDataUri = \App\Support\Code39Barcode::asDataUri($barcodeValue, 72);
BLADE;

// ── NEW @php block for pdf/waybill.blade.php ──────────────────────────────────
$newPdfBlock = <<<'BLADE'
@php
  // Direct barcode resolution — order->waybill_number IS the Fardar scannable ID.
  $incomingRaw = $fardar_raw ?? [];
  if (!is_array($incomingRaw)) { $incomingRaw = []; }

  $barcodeSource = null;
  foreach ([
    $barcode_value ?? null,
    $waybill_number ?? null,
    $order->waybill_number ?? null,
    $order->courier_waybill_id ?? null,
    $incomingRaw['waybill_no'] ?? null,
    $incomingRaw['waybill_id'] ?? null,
    data_get($order, 'waybill.waybill_number'),
    data_get($order, 'waybill.courier_response.raw_response.waybill_no'),
    data_get($order, 'waybill.barcode'),
  ] as $_bc) {
    if (!is_string($_bc) || trim($_bc) === '') continue;
    // Reject ONLY pure-placeholder: "API" followed by ONLY dashes and no digits.
    if (preg_match('/^api-+$/i', trim($_bc)) && !preg_match('/[0-9]/', $_bc)) continue;
    $barcodeSource = trim($_bc);
    break;
  }

  $barcodeValue = \App\Support\Code39Barcode::normalizeForCode39((string) ($barcodeSource ?: 'UNKNOWN'));
  $barcodeDataUri = \App\Support\Code39Barcode::asDataUri($barcodeValue, 72);

  $fardarRaw = $incomingRaw ?: data_get($order, 'waybill.courier_response.raw_response', []);
  if (!is_array($fardarRaw)) { $fardarRaw = []; }
BLADE;

$newBlocks = [
    $fixes[0]['file'] => $newWaybillBlock,
    $fixes[1]['file'] => $newPdfBlock,
];

foreach ($fixes as $fix) {
    $path  = $fix['file'];
    $label = $fix['label'];

    if (!file_exists($path)) {
        echo "SKIP  $label — file not found\n";
        continue;
    }

    $content = file_get_contents($path);

    // Match the @php block up to and including the $barcodeDataUri line.
    $pattern = '/@php\s.*?\$barcodeDataUri\s*=\s*[^\n]+;/s';
    if (!preg_match($pattern, $content)) {
        echo "SKIP  $label — pattern not matched (already patched?)\n";
        // Still try to show what's there
        $pos = strpos($content, '@php');
        if ($pos !== false) {
            echo "      First @php:\n" . substr($content, $pos, 300) . "\n---\n";
        }
        continue;
    }

    $newContent = preg_replace($pattern, $newBlocks[$path], $content, 1);
    if ($newContent === null || $newContent === $content) {
        echo "FAIL  $label — replacement produced no change\n";
        continue;
    }

    file_put_contents($path, $newContent);
    echo "OK    $label — patched\n";

    // Verify the new block is present.
    $verify = file_get_contents($path);
    echo "      barcode line: " . (strpos($verify, 'ONLY pure-placeholder') !== false ? 'NEW CODE FOUND' : 'OLD CODE STILL PRESENT') . "\n";
}

echo "\nDone. Run: php artisan optimize:clear\n";
echo "Then delete this file: rm patch_waybill.php\n";
