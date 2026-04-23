<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body { font-family: Arial, sans-serif; font-size: 11px; color: #000; }
  .waybill { border: 2px solid #000; padding: 10px; width: 100%; }
  .header { display: flex; justify-content: space-between; align-items: center; border-bottom: 2px solid #000; padding-bottom: 8px; margin-bottom: 8px; }
  .logo { font-size: 20px; font-weight: bold; color: #6D28D9; }
  .waybill-num { font-size: 18px; font-weight: bold; text-align: right; }
  .section { margin-bottom: 8px; padding: 6px; border: 1px solid #ddd; }
  .section-title { font-weight: bold; font-size: 9px; color: #666; text-transform: uppercase; margin-bottom: 4px; }
  .section-value { font-size: 13px; font-weight: bold; }
  .row { display: flex; gap: 8px; margin-bottom: 6px; }
  .col { flex: 1; }
  .barcode { text-align: center; font-size: 30px; font-family: 'Libre Barcode 128', monospace; padding: 8px 0; border: 1px solid #ddd; margin-bottom: 6px; }
  .footer { border-top: 1px dashed #000; padding-top: 6px; font-size: 9px; color: #666; text-align: center; }
  .cod-badge { background: #6D28D9; color: white; padding: 4px 12px; font-size: 14px; font-weight: bold; display: inline-block; border-radius: 4px; }
</style>
</head>
<body>
<div class="waybill">
  <div class="header">
    <div>
      <div class="logo">{{ config('cod.platform_name', 'DeliverLK') }}</div>
      <div style="font-size:9px;color:#666;">COD Logistics Platform</div>
    </div>
    <div class="waybill-num">
      #{{ $waybill_number }}<br>
      <span class="cod-badge">COD</span>
    </div>
  </div>

  <div class="barcode">{{ $waybill_number }}</div>

  <div class="row">
    <div class="col">
      <div class="section">
        <div class="section-title">From (Seller)</div>
        <div class="section-value">{{ $seller->business_name ?? $seller->name }}</div>
        <div>{{ $seller->mobile }}</div>
        <div>{{ $seller->city ?? 'Sri Lanka' }}</div>
      </div>
    </div>
    <div class="col">
      <div class="section" style="background:#f9f5ff;">
        <div class="section-title">COD Amount</div>
        <div style="font-size:22px;font-weight:bold;color:#6D28D9;">
          Rs. {{ number_format($order->cod_amount, 2) }}
        </div>
      </div>
    </div>
  </div>

  <div class="section" style="border: 2px solid #000;">
    <div class="section-title">Deliver To</div>
    <div class="section-value" style="font-size:16px;">{{ strtoupper($order->customer_name) }}</div>
    <div style="font-size:12px;margin-top:2px;">{{ $order->customer_address }}</div>
    <div style="font-size:12px;">{{ $order->customer_city }}, {{ $order->customer_district }}</div>
    <div style="font-size:13px;font-weight:bold;margin-top:4px;">📞 {{ $order->customer_phone }}</div>
    @if($order->customer_alt_phone)
    <div style="font-size:11px;">Alt: {{ $order->customer_alt_phone }}</div>
    @endif
  </div>

  <div class="section">
    <div class="section-title">Item Details</div>
    <div>{{ $order->product_name }} × {{ $order->quantity }}</div>
    @if($order->special_instructions)
    <div style="color:#c00;font-size:10px;margin-top:3px;">⚠ {{ $order->special_instructions }}</div>
    @endif
  </div>

  <div class="row">
    <div class="col">
      <div class="section-title">Order #</div>
      <div style="font-weight:bold;">{{ $order->order_number }}</div>
    </div>
    <div class="col">
      <div class="section-title">Generated</div>
      <div>{{ $generated_at }}</div>
    </div>
  </div>

  <div class="footer">
    This waybill is system generated. For queries contact: support@codplatform.lk
  </div>
</div>
</body>
</html>
