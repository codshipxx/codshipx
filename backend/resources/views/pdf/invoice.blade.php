<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<style>
  * { margin: 0; padding: 0; box-sizing: border-box; }
  body { font-family: DejaVu Sans, Arial, sans-serif; font-size: 11px; color: #222; background: #fff; padding: 20px; }
  .header { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 20px; border-bottom: 2px solid #1b2642; padding-bottom: 12px; }
  .company-name { font-size: 22px; font-weight: bold; color: #1b2642; }
  .company-sub { font-size: 10px; color: #555; margin-top: 2px; }
  .invoice-title { text-align: right; }
  .invoice-title h1 { font-size: 28px; font-weight: bold; color: #1b2642; letter-spacing: 3px; }
  .invoice-title .invoice-no { font-size: 11px; color: #555; margin-top: 4px; }
  .meta-section { display: flex; justify-content: space-between; margin: 16px 0; }
  .meta-box { width: 48%; }
  .meta-box h4 { font-size: 10px; font-weight: bold; color: #666; text-transform: uppercase; letter-spacing: 1px; margin-bottom: 6px; border-bottom: 1px solid #ddd; padding-bottom: 4px; }
  .meta-box p { font-size: 10.5px; line-height: 1.6; color: #333; }
  .meta-row { display: flex; justify-content: space-between; margin: 12px 0; background: #f7f8fa; border-radius: 4px; padding: 8px 10px; }
  .meta-row .item { text-align: center; }
  .meta-row .item label { display: block; font-size: 9px; color: #777; text-transform: uppercase; letter-spacing: 0.5px; }
  .meta-row .item span { display: block; font-size: 11px; font-weight: bold; color: #1b2642; margin-top: 2px; }
  table { width: 100%; border-collapse: collapse; margin-top: 12px; }
  thead tr { background: #1b2642; color: #fff; }
  thead th { padding: 7px 10px; font-size: 10px; font-weight: bold; text-align: left; letter-spacing: 0.5px; }
  tbody tr:nth-child(even) { background: #f7f8fa; }
  tbody td { padding: 7px 10px; font-size: 10.5px; color: #333; }
  tfoot tr td { padding: 6px 10px; }
  .total-row td { border-top: 1px solid #ddd; }
  .grand-total td { background: #1b2642; color: #fff; font-weight: bold; font-size: 12px; }
  .footer { margin-top: 24px; text-align: center; font-size: 10px; color: #888; border-top: 1px solid #eee; padding-top: 12px; }
  .status-badge { display: inline-block; padding: 2px 8px; border-radius: 10px; font-size: 9px; font-weight: bold; background: #dbeafe; color: #1e40af; text-transform: uppercase; }
</style>
</head>
<body>

<!-- Header -->
<div class="header">
  <div>
    <div class="company-name">{{ $order->seller->business_name ?? $order->seller->name ?? 'EzBiz Seller' }}</div>
    <div class="company-sub">{{ $order->seller->address ?? '' }}</div>
    <div class="company-sub">Tel: {{ $order->seller->phone ?? '' }}</div>
  </div>
  <div class="invoice-title">
    <h1>INVOICE</h1>
    <div class="invoice-no">Invoice #{{ $order->order_number }}</div>
    <div class="invoice-no">Date: {{ $order->created_at->format('d M Y') }}</div>
  </div>
</div>

<!-- Meta info row -->
<div class="meta-row">
  <div class="item">
    <label>Waybill ID</label>
    <span>{{ $order->waybill_number ?? $order->courier_waybill_id ?? '-' }}</span>
  </div>
  <div class="item">
    <label>Order Number</label>
    <span>{{ $order->order_number }}</span>
  </div>
  <div class="item">
    <label>Date</label>
    <span>{{ $order->created_at->format('d/m/Y') }}</span>
  </div>
  <div class="item">
    <label>Lead Source</label>
    <span>{{ $order->lead_source ?? '-' }}</span>
  </div>
  <div class="item">
    <label>COD Amount</label>
    <span>Rs. {{ number_format($order->cod_amount, 2) }}</span>
  </div>
  <div class="item">
    <label>Payment Type</label>
    <span>{{ strtoupper($order->payment_type ?? 'COD') }}</span>
  </div>
</div>

<!-- From / To -->
<div class="meta-section">
  <div class="meta-box">
    <h4>FROM</h4>
    <p><strong>{{ $order->seller->business_name ?? $order->seller->name ?? '' }}</strong></p>
    <p>{{ $order->seller->address ?? '' }}</p>
    <p>{{ $order->seller->phone ?? '' }}</p>
    <p>{{ $order->seller->email ?? '' }}</p>
  </div>
  <div class="meta-box">
    <h4>INVOICE TO</h4>
    <p><strong>{{ $order->customer_name }}</strong></p>
    <p>{{ $order->customer_address }}</p>
    <p>{{ $order->customer_city ?? '' }}{{ $order->customer_city && $order->customer_district ? ', ' : '' }}{{ $order->customer_district ?? '' }}</p>
    <p>{{ $order->customer_phone }}</p>
    @if($order->customer_alt_phone ?? $order->customer_phone_2 ?? null)
    <p>{{ $order->customer_alt_phone ?? $order->customer_phone_2 }}</p>
    @endif
  </div>
</div>

<!-- Items table -->
<table>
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
      <td style="text-align:right">{{ number_format($item->selling_price, 2) }}</td>
      <td style="text-align:right">{{ number_format($item->total, 2) }}</td>
    </tr>
    @empty
    <tr>
      <td>1</td>
      <td>{{ $order->product_name ?? 'Order' }}</td>
      <td>{{ $order->product_description ?? '' }}</td>
      <td style="text-align:center">{{ $order->quantity ?? 1 }}</td>
      <td style="text-align:right">{{ number_format($order->cod_amount, 2) }}</td>
      <td style="text-align:right">{{ number_format($order->cod_amount, 2) }}</td>
    </tr>
    @endforelse
  </tbody>
  <tfoot>
    <tr class="total-row">
      <td colspan="5" style="text-align:right; font-weight:500; color:#555;">Subtotal</td>
      <td style="text-align:right">{{ number_format(($order->items ?? collect())->sum('total') ?: $order->cod_amount, 2) }}</td>
    </tr>
    <tr>
      <td colspan="5" style="text-align:right; font-weight:500; color:#555;">Delivery Charge</td>
      <td style="text-align:right">{{ number_format($order->delivery_charge ?? 0, 2) }}</td>
    </tr>
    <tr class="grand-total">
      <td colspan="5" style="text-align:right">GRAND TOTAL</td>
      <td style="text-align:right">Rs. {{ number_format($order->cod_amount, 2) }}</td>
    </tr>
  </tfoot>
</table>

<!-- Footer -->
<div class="footer">
  <p>Thank you for your business! For queries contact: {{ $order->seller->phone ?? '' }} | {{ $order->seller->email ?? '' }}</p>
  <p style="margin-top:4px; color:#aaa; font-size:9px;">This is a computer-generated invoice. No signature required.</p>
</div>

</body>
</html>
