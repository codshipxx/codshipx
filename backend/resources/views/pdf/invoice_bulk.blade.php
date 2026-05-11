<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body { font-family: DejaVu Sans, Arial, sans-serif; font-size: 11px; color: #222; background: #fff; }
  .page { page-break-after: always; padding: 16px 18px; }
  .page:last-child { page-break-after: auto; }
  .sheet { border: 1px solid #e5e7eb; padding: 14px 16px; }
  .header { width: 100%; margin-bottom: 14px; border-collapse: collapse; }
  .header td { vertical-align: top; }
  .logo { max-width: 190px; max-height: 52px; display: block; }
  .logo-fallback { color: #d11111; font-size: 42px; font-weight: 900; letter-spacing: 1px; line-height: 1; }
  .invoice-title { text-align: right; font-size: 44px; color: #2a73d9; letter-spacing: 2px; font-weight: 300; }
  .info-grid { width: 100%; border-top: 1px solid #d9d9d9; padding-top: 10px; margin-top: 8px; border-collapse: collapse; }
  .info-grid td { vertical-align: top; }
  .from-label, .to-label { color: #9ca3af; font-size: 9px; text-transform: uppercase; letter-spacing: 1px; margin-bottom: 3px; }
  .meta-list { font-size: 11px; line-height: 1.45; color: #4b5563; text-align: right; }
  .meta-list .k { color: #6b7280; width: 82px; display: inline-block; text-align: right; margin-right: 4px; }
  .meta-list .v { color: #4b5563; font-weight: 600; }
  .table { width: 100%; border-collapse: collapse; margin-top: 14px; }
  .table thead tr { background: #2a73d9; color: #fff; }
  .table th { padding: 8px 9px; font-size: 10px; text-align: left; font-weight: 700; letter-spacing: .3px; }
  .table td { padding: 8px 9px; font-size: 10.5px; border-bottom: 1px solid #eceff3; }
  .table .num { text-align: right; }
  .totals { width: 100%; margin-top: 4px; border-collapse: collapse; }
  .totals td { padding: 5px 9px; font-size: 11px; }
  .totals .label { text-align: right; color: #6b7280; }
  .totals .val { text-align: right; color: #4b5563; width: 120px; }
  .totals .grand td { background: #2a73d9; color: #fff; font-weight: 700; }
  .barcode-wrap { text-align: center; margin-top: 12px; }
  .barcode-wrap img { width: 220px; height: 28px; }
  .barcode-text { font-family: monospace; font-size: 11px; letter-spacing: 1px; margin-top: 3px; color: #4b5563; }
  .footer { margin-top: 10px; text-align: center; color: #9ca3af; font-size: 10px; border-top: 1px dashed #e5e7eb; padding-top: 8px; }
</style>
</head>
<body>
@foreach($orders as $order)
  @php
    $seller = $order->seller;
    $waybill = $order->waybill;
    $fardarRaw = data_get($waybill, 'courier_response.raw_response', []);
    if (!is_array($fardarRaw)) {
      $fardarRaw = [];
    }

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
          $remote = @file_get_contents($logoSource);
          if ($remote !== false) {
            $logoBinary = $remote;
          }
        } else {
          $candidatePathPublic = public_path($normalized);
          $candidatePathStorage = str_starts_with($normalized, 'storage/')
            ? public_path($normalized)
            : public_path('storage/' . $normalized);

          foreach ([$candidatePathPublic, $candidatePathStorage] as $candidatePath) {
            if (is_file($candidatePath)) {
              $logoBinary = @file_get_contents($candidatePath);
              $detected = @mime_content_type($candidatePath);
              if ($detected) {
                $logoMime = $detected;
              }
              break;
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

    $waybillNo = $fardarRaw['waybill_no'] ?? $waybill?->waybill_number ?? $order->courier_waybill_id ?? $order->waybill_number ?? '-';
    $barcodeValue = strtoupper($waybill?->barcode ?? $waybillNo);
    $barcodeDataUri = \App\Support\Code39Barcode::asDataUri($barcodeValue, 40);

    $items = $order->items ?? collect();
    $itemsTotal = (float) ($items->sum('total') ?: ($order->cod_amount - $order->delivery_charge));
    if ($itemsTotal < 0) {
      $itemsTotal = 0;
    }
  @endphp

  <div class="page">
    <div class="sheet">
      <table class="header" cellspacing="0" cellpadding="0">
        <tr>
          <td>
            @if($logoDataUri)
              <img src="{{ $logoDataUri }}" alt="Seller logo" class="logo" />
            @else
              <div class="logo-fallback">{{ strtoupper($seller->business_name ?? $seller->name ?? 'SELLER') }}</div>
            @endif
          </td>
          <td style="text-align:right;">
            <div class="invoice-title">INVOICE</div>
          </td>
        </tr>
      </table>

      <table class="info-grid" cellspacing="0" cellpadding="0">
        <tr>
          <td style="width:52%; padding-right:10px;">
            <div class="from-label">From</div>
            <div style="font-size:11px; color:#4b5563; line-height:1.4;">
              <strong>{{ $seller->business_name ?? $seller->name ?? '-' }}</strong><br>
              {{ $seller->address ?? '-' }}<br>
              {{ $seller->mobile ?? '-' }}
            </div>
            <div style="height:10px"></div>
            <div class="to-label">Invoice To</div>
            <div style="font-size:11px; color:#4b5563; line-height:1.4;">
              <strong>{{ $order->customer_name }}</strong><br>
              {{ $order->customer_address }}<br>
              {{ $order->customer_city ?? '' }}{{ $order->customer_city && $order->customer_district ? ', ' : '' }}{{ $order->customer_district ?? '' }}<br>
              {{ $order->customer_phone }}
            </div>
          </td>
          <td style="width:48%;">
            <div class="meta-list">
              <div><span class="k">Waybill No :</span><span class="v">{{ $waybillNo }}</span></div>
              <div><span class="k">Order No :</span><span class="v">{{ $order->order_number }}</span></div>
              <div><span class="k">Date :</span><span class="v">{{ $order->created_at->format('d M Y') }}</span></div>
              <div><span class="k">Lead Source :</span><span class="v">{{ $order->lead_source ?? '-' }}</span></div>
              <div><span class="k">COD Amount :</span><span class="v">{{ number_format((float)$order->cod_amount, 2) }}</span></div>
              <div><span class="k">Payment Type :</span><span class="v">{{ str_replace('_', ' ', ucwords($order->payment_type ?? 'cod')) }}</span></div>
            </div>
          </td>
        </tr>
      </table>

      <table class="table">
        <thead>
          <tr>
            <th>#</th>
            <th>Item</th>
            <th>Description</th>
            <th style="text-align:center">Qty</th>
            <th style="text-align:right">Unit Price</th>
            <th style="text-align:right">Total</th>
          </tr>
        </thead>
        <tbody>
          @forelse($order->items ?? [] as $i => $item)
          <tr>
            <td>{{ $i + 1 }}</td>
            <td>{{ $item->item_code ?? $item->product->name ?? 'Item' }}</td>
            <td>{{ $item->description ?? '' }}</td>
            <td style="text-align:center">{{ $item->quantity }}</td>
            <td class="num">{{ number_format($item->selling_price, 2) }}</td>
            <td class="num">{{ number_format($item->total, 2) }}</td>
          </tr>
          @empty
          <tr>
            <td>1</td>
            <td>{{ $order->product_name ?? 'Order' }}</td>
            <td>{{ $order->product_description ?? '' }}</td>
            <td style="text-align:center">{{ $order->quantity ?? 1 }}</td>
            <td class="num">{{ number_format($itemsTotal, 2) }}</td>
            <td class="num">{{ number_format($itemsTotal, 2) }}</td>
          </tr>
          @endforelse
        </tbody>
      </table>

      <table class="totals" cellspacing="0" cellpadding="0">
        <tr>
          <td class="label">Subtotal</td>
          <td class="val">{{ number_format($itemsTotal, 2) }}</td>
        </tr>
        <tr>
          <td class="label">Delivery Charge</td>
          <td class="val">{{ number_format((float)($order->delivery_charge ?? 0), 2) }}</td>
        </tr>
        <tr class="grand">
          <td class="label">Grand Total</td>
          <td class="val">{{ number_format((float)$order->cod_amount, 2) }}</td>
        </tr>
      </table>

      <div class="barcode-wrap">
        <img src="{{ $barcodeDataUri }}" alt="Invoice barcode" />
        <div class="barcode-text">{{ $barcodeValue }}</div>
      </div>

      <div class="footer">
        Thank you for choosing us - your trust means everything.
      </div>
    </div>
  </div>
@endforeach
</body>
</html>
