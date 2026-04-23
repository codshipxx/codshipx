<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body { font-family: Arial, sans-serif; font-size: 11px; color: #1a1a2e; background: #fff; }
  .page { width: 100%; padding: 12px; }
  .header { display: flex; justify-content: space-between; align-items: center; border-bottom: 3px solid #7c3aed; padding-bottom: 8px; margin-bottom: 10px; }
  .brand { font-size: 20px; font-weight: bold; color: #7c3aed; }
  .brand span { color: #06b6d4; }
  .waybill-no { font-size: 14px; font-weight: bold; text-align: right; }
  .waybill-no small { display: block; font-size: 10px; color: #666; font-weight: normal; }
  .grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-bottom: 8px; }
  .box { border: 1px solid #ddd; border-radius: 4px; padding: 8px; }
  .box-title { font-weight: bold; font-size: 10px; text-transform: uppercase; color: #7c3aed; margin-bottom: 4px; }
  .row { margin-bottom: 2px; }
  .row label { color: #666; }
  .cod-box { background: #7c3aed; color: #fff; text-align: center; padding: 10px; border-radius: 4px; margin: 8px 0; }
  .cod-box .amount { font-size: 22px; font-weight: bold; }
  .cod-box small { font-size: 10px; opacity: 0.85; }
  .barcode-section { text-align: center; border: 1px solid #ddd; border-radius: 4px; padding: 8px; }
  .barcode-text { font-family: 'Courier New', monospace; font-size: 13px; font-weight: bold; letter-spacing: 2px; margin-top: 4px; }
  .footer { margin-top: 8px; border-top: 1px solid #ddd; padding-top: 6px; font-size: 9px; color: #888; text-align: center; }
  .product-box { border: 1px solid #ddd; border-radius: 4px; padding: 8px; margin-bottom: 8px; }
  .status-tag { display: inline-block; background: #06b6d4; color: #fff; font-size: 9px; padding: 2px 6px; border-radius: 10px; margin-top: 2px; }
</style>
</head>
<body>
<div class="page">
  <!-- Header -->
  <div class="header">
    <div>
      <div class="brand">Deliver<span>LK</span></div>
      <div style="font-size:9px;color:#888;">Cash on Delivery Platform · Sri Lanka</div>
    </div>
    <div class="waybill-no">
      {{ $waybill->waybill_number }}
      <small>Waybill No.</small>
    </div>
  </div>

  <!-- COD Amount Banner -->
  <div class="cod-box">
    <div><small>CASH ON DELIVERY AMOUNT</small></div>
    <div class="amount">Rs. {{ number_format($order->cod_amount, 2) }}</div>
    <div><small>Collect from customer on delivery</small></div>
  </div>

  <!-- Sender & Receiver -->
  <div class="grid-2">
    <div class="box">
      <div class="box-title">📦 From (Seller)</div>
      <div class="row"><strong>{{ $order->seller->business_name ?? $order->seller->name }}</strong></div>
      <div class="row"><label>Mobile: </label>{{ $order->seller->mobile }}</div>
      @if($order->seller->business_address)
      <div class="row"><label>Address: </label>{{ $order->seller->business_address }}</div>
      @endif
      <div class="row"><label>Order No: </label>{{ $order->order_number }}</div>
    </div>
    <div class="box">
      <div class="box-title">🏠 To (Customer)</div>
      <div class="row"><strong>{{ $order->customer_name }}</strong></div>
      <div class="row"><label>Mobile: </label>{{ $order->customer_phone }}</div>
      @if($order->customer_alt_phone)
      <div class="row"><label>Alt: </label>{{ $order->customer_alt_phone }}</div>
      @endif
      <div class="row"><label>Address: </label>{{ $order->customer_address }}</div>
      <div class="row"><label>City: </label>{{ $order->customer_city }}, {{ $order->customer_district }}</div>
      @if($order->customer_postal_code)
      <div class="row"><label>Postal: </label>{{ $order->customer_postal_code }}</div>
      @endif
    </div>
  </div>

  <!-- Product Info -->
  <div class="product-box">
    <div class="box-title">📋 Product Details</div>
    <div class="row"><strong>{{ $order->product_name }}</strong> × {{ $order->quantity }}</div>
    @if($order->product_description)
    <div class="row" style="color:#555;">{{ $order->product_description }}</div>
    @endif
    @if($order->special_instructions)
    <div class="row" style="color:#7c3aed;"><label>Special Instructions: </label>{{ $order->special_instructions }}</div>
    @endif
    <div><span class="status-tag">{{ strtoupper($order->status) }}</span></div>
  </div>

  <!-- Barcode / Tracking -->
  <div class="barcode-section">
    <div style="font-size:9px;color:#888;">SCAN / TRACKING NUMBER</div>
    <div class="barcode-text">{{ $waybill->barcode ?? $waybill->waybill_number }}</div>
    @if($waybill->courier_name ?? false)
    <div style="font-size:9px;color:#555;margin-top:4px;">Courier: {{ $waybill->courier_name }}</div>
    @endif
  </div>

  <!-- Footer -->
  <div class="footer">
    Generated: {{ now()->format('d M Y H:i') }} · DeliverLK COD Platform · www.deliverlk.lk
  </div>
</div>
</body>
</html>
