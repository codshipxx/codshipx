<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<style>
  @page { size: 100mm 150mm; margin: 0; }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: DejaVu Sans, Arial, sans-serif; font-size: 7.7px; color: #000; margin: 0; padding: 0; }
  .label { width: 88mm; margin: 6mm 6mm 7mm 6mm; border: 0.5mm solid #000; page-break-inside: avoid; }
  .label-break { page-break-after: always; }
  .title { text-align: center; font-weight: 700; font-size: 4.4mm; border-bottom: 0.28mm solid #000; padding: 0.8mm 0 0.75mm; }
  .barcode-wrap { text-align: center; border-bottom: 0.28mm solid #000; padding: 0.75mm 1.4mm 0.65mm; }
  .barcode-img { width: 100%; height: 13.2mm; display: block; }
  .barcode-text { font-size: 2.6mm; font-weight: 700; margin-top: 0.25mm; }
  .row { width: 100%; border-collapse: collapse; table-layout: fixed; }
  .row td { padding: 0.72mm 1.05mm; vertical-align: top; border-bottom: 0.28mm solid #000; }
  .row-2 td:first-child { border-right: 0.28mm solid #000; width: 47%; }
  .label-sm { font-size: 2mm; font-weight: 700; color: #000; text-transform: uppercase; line-height: 1.1; }
  .val { font-size: 3.05mm; font-weight: 800; line-height: 1.15; }
  .meta { font-size: 2.7mm; font-weight: 700; line-height: 1.17; }
  .remarks { min-height: 5.8mm; }
  .logo-row td:first-child { width: 47%; border-right: 0.28mm solid #000; }
  .seller-logo { max-width: 29mm; max-height: 9mm; display: block; }
  .seller-logo-fallback { color: #c1121f; font-size: 5.6mm; font-weight: 800; letter-spacing: 0.2mm; }
  .return { font-size: 2.35mm; line-height: 1.2; padding: 0.7mm 1.05mm 0.9mm; }
</style>
</head>
<body>
@foreach($orders as $order)
  @php
    $waybill = $order->waybill;

    $isUsable = function ($value) {
      if (!is_string($value) || trim($value) === '') {
        return false;
      }
      $value = trim($value);
      if (preg_match('/^api-+$/i', $value)) {
        return false;
      }
      $core = preg_replace('/[-_\s]+/', '', $value);
      return is_string($core) && strlen($core) >= 4;
    };

    $resolvedBarcode = null;
    foreach ([
      $order->waybill_number,
      $order->courier_waybill_id,
      data_get($waybill, 'courier_response.raw_response.waybill_no'),
      data_get($waybill, 'courier_response.raw_response.waybill_id'),
      data_get($waybill, 'waybill_number'),
      data_get($waybill, 'barcode'),
    ] as $candidate) {
      if ($isUsable($candidate)) {
        $resolvedBarcode = trim($candidate);
        break;
      }
    }

    $barcodeValue = \App\Support\Code39Barcode::normalizeForCode39((string) ($resolvedBarcode ?: 'UNKNOWN'));
    $barcodeDataUri = \App\Support\Code39Barcode::asDataUri($barcodeValue, 30);

    $seller = $order->seller;
    $sellerName = ($seller->business_name ?: $seller->name);
    $sellerPhone = $seller->mobile ?: '-';
    $sellerAddress = $seller->address ?: '-';
    $customerPhone2 = $order->customer_phone_2 ?: ($order->customer_alt_phone ?: null);
    $customerAddress = trim(($order->customer_address ?: '-') . ($order->customer_city ? ', ' . $order->customer_city : '') . ($order->customer_district ? ', ' . $order->customer_district : ''));
    $fardarRaw = data_get($waybill, 'courier_response.raw_response', []);
    if (!is_array($fardarRaw)) {
      $fardarRaw = [];
    }
    $parcelWeight = $fardarRaw['parcel_weight'] ?? $fardarRaw['weight'] ?? $order->weight ?? '-';
    $orderRef = $fardarRaw['order_id'] ?? $order->order_number ?? '-';

    $orderItems = $order->relationLoaded('items')
      ? collect($order->items)
      : $order->items()->get();
    $itemLines = $orderItems
      ->map(function ($item) {
        $name = trim((string) ($item->description ?: $item->item_code ?: 'Item'));
        $qty = (int) ($item->quantity ?? 0);
        return $name . ' x ' . max(1, $qty);
      })
      ->filter()
      ->values();
    $descriptionText = $itemLines->isNotEmpty()
      ? $itemLines->implode(' | ')
      : ($order->product_name ?: '-');

    $logoSource = $seller->profile_photo ?? null;
    $logoDataUri = null;
    if ($logoSource) {
      if (str_starts_with($logoSource, 'data:image/')) {
        $logoDataUri = $logoSource;
      } else {
        $logoBinary = null;
        $logoMime = 'image/png';

        $normalized = ltrim((string) $logoSource, '/');
        $publicRelativePath = str_starts_with($normalized, 'storage/')
          ? substr($normalized, strlen('storage/'))
          : $normalized;

        if (\Illuminate\Support\Facades\Storage::disk('public')->exists($publicRelativePath)) {
          $logoBinary = \Illuminate\Support\Facades\Storage::disk('public')->get($publicRelativePath);
          $logoMime = \Illuminate\Support\Facades\Storage::disk('public')->mimeType($publicRelativePath) ?: $logoMime;
        } elseif (str_starts_with($logoSource, 'http://') || str_starts_with($logoSource, 'https://')) {
          $remoteContent = @file_get_contents($logoSource);
          if ($remoteContent !== false) {
            $logoBinary = $remoteContent;
          }
        } else {
          $candidatePathPublic = public_path($normalized);
          $candidatePathStorage = str_starts_with($normalized, 'storage/')
            ? public_path($normalized)
            : public_path('storage/' . $normalized);
          foreach ([$candidatePathPublic, $candidatePathStorage] as $candidate) {
            if (file_exists($candidate)) {
              $logoBinary = @file_get_contents($candidate) ?: null;
              if ($logoBinary) {
                break;
              }
            }
          }
        }

        if ($logoBinary) {
          $imageInfo = @getimagesizefromstring($logoBinary);
          if (is_array($imageInfo) && !empty($imageInfo['mime'])) {
            $logoMime = $imageInfo['mime'];
          }
          $logoDataUri = 'data:' . $logoMime . ';base64,' . base64_encode($logoBinary);
        }
      }
    }
  @endphp

  <div class="label{{ !$loop->last ? ' label-break' : '' }}">
    <div class="title">PROOF OF DELIVERY</div>

      <div class="barcode-wrap">
        <img src="{{ $barcodeDataUri }}" alt="Waybill barcode" class="barcode-img" />
        <div class="barcode-text">{{ $barcodeValue }}</div>
      </div>

      <table class="row row-2" cellspacing="0" cellpadding="0">
        <tr>
          <td>
            <div class="label-sm">Courier Express</div>
            <div class="meta">FARDAR EXPRESS DOMESTIC (PVT) LTD<br>NEW API</div>
          </td>
          <td style="text-align:center;">
            <div class="label-sm">COD Amount</div>
            <div class="val" style="font-size:4.9mm; line-height:1.03; font-weight:800;">Rs. {{ number_format((float) $order->cod_amount, 2) }}</div>
          </td>
        </tr>
      </table>

      <table class="row" cellspacing="0" cellpadding="0">
        <tr>
          <td>
            <div class="label-sm">Customer</div>
            <div class="val">{{ $order->customer_name ?: '-' }}</div>
          </td>
        </tr>
      </table>

      <table class="row" cellspacing="0" cellpadding="0">
        <tr>
          <td>
            <div class="label-sm">Address</div>
            <div class="meta">{{ $customerAddress }}</div>
          </td>
        </tr>
      </table>

      <table class="row row-2" cellspacing="0" cellpadding="0">
        <tr>
          <td>
            <div class="label-sm">Phone</div>
            <div class="meta">{{ $order->customer_phone ?: '-' }}@if($customerPhone2)<br>{{ $customerPhone2 }}@endif</div>
          </td>
          <td>
            <div class="label-sm">Order / Weight</div>
            <div class="meta">Order: {{ $orderRef }}<br>Weight: {{ $parcelWeight }} Kg</div>
          </td>
        </tr>
      </table>

      <table class="row" cellspacing="0" cellpadding="0">
        <tr>
          <td>
            <div class="label-sm">Description</div>
            <div class="meta">{{ $descriptionText }}</div>
          </td>
        </tr>
      </table>

      <table class="row" cellspacing="0" cellpadding="0">
        <tr>
          <td>
            <div class="label-sm">Remarks</div>
            <div class="remarks meta">{{ $order->dispatch_remarks ?: '-' }}</div>
          </td>
        </tr>
      </table>

      <table class="row logo-row" cellspacing="0" cellpadding="0">
        <tr>
          <td>
            @if($logoDataUri)
              <img src="{{ $logoDataUri }}" alt="Seller logo" class="seller-logo" />
            @else
              <div class="seller-logo-fallback">{{ strtoupper($sellerName) }}</div>
            @endif
          </td>
          <td>
            <div class="val" style="font-size:3.6mm;">{{ $sellerName }}</div>
            <div class="meta">{{ $sellerPhone }}</div>
          </td>
        </tr>
      </table>

    <div class="return"><strong>Return To:</strong> {{ $sellerAddress }}</div>
  </div>
@endforeach
</body>
</html>
