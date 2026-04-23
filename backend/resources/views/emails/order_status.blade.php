<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8">
<style>
  body { font-family: Arial, sans-serif; background: #f4f4f4; margin: 0; padding: 0; }
  .container { max-width: 600px; margin: 30px auto; background: #fff; border-radius: 8px; overflow: hidden; box-shadow: 0 2px 8px rgba(0,0,0,0.1); }
  .header { background: #4f46e5; padding: 30px 40px; text-align: center; }
  .header h1 { color: #fff; margin: 0; font-size: 24px; }
  .header p { color: #c7d2fe; margin: 6px 0 0; font-size: 14px; }
  .body { padding: 35px 40px; color: #333; line-height: 1.7; }
  .status-box { border-radius: 8px; padding: 18px 22px; margin: 20px 0; font-weight: bold; font-size: 16px; text-align: center; }
  .status-pending       { background: #fef3c7; border: 1px solid #fcd34d; color: #92400e; }
  .status-dispatched    { background: #dbeafe; border: 1px solid #93c5fd; color: #1e40af; }
  .status-in_transit    { background: #ede9fe; border: 1px solid #c4b5fd; color: #5b21b6; }
  .status-out_for_delivery { background: #ffedd5; border: 1px solid #fdba74; color: #9a3412; }
  .status-delivered     { background: #dcfce7; border: 1px solid #86efac; color: #166534; }
  .status-returned      { background: #fee2e2; border: 1px solid #fca5a5; color: #991b1b; }
  .status-cancelled     { background: #f3f4f6; border: 1px solid #d1d5db; color: #374151; }
  .order-details { background: #f9fafb; border: 1px solid #e5e7eb; border-radius: 8px; padding: 16px 20px; margin: 16px 0; }
  .order-details table { width: 100%; border-collapse: collapse; }
  .order-details td { padding: 5px 0; font-size: 14px; color: #555; }
  .order-details td:first-child { font-weight: 600; color: #333; width: 140px; }
  .note-box { background: #fffbeb; border-left: 4px solid #f59e0b; padding: 12px 16px; margin: 16px 0; border-radius: 0 6px 6px 0; font-size: 14px; color: #78350f; }
  .footer { background: #f9fafb; padding: 20px 40px; text-align: center; color: #888; font-size: 13px; border-top: 1px solid #e5e7eb; }
  .btn { display: inline-block; padding: 12px 28px; background: #4f46e5; color: #fff; text-decoration: none; border-radius: 6px; font-weight: bold; margin: 16px 0; }
</style>
</head>
<body>
<div class="container">
  <div class="header">
    <h1>📦 Order Status Update</h1>
    <p>Order #{{ $order->order_number }}</p>
  </div>
  <div class="body">
    <p>Hi <strong>{{ $order->seller->name ?? 'Seller' }}</strong>,</p>
    <p>Your order status has been updated:</p>

    @php
      $statusLabel = ucwords(str_replace('_', ' ', $newStatus));
      $statusClass = 'status-' . str_replace(' ', '_', $newStatus);
    @endphp

    <div class="status-box {{ $statusClass }}">
      🔄 {{ $statusLabel }}
    </div>

    <div class="order-details">
      <table>
        <tr><td>Order #</td><td>{{ $order->order_number }}</td></tr>
        <tr><td>Customer</td><td>{{ $order->customer_name }}</td></tr>
        <tr><td>Address</td><td>{{ $order->customer_address }}, {{ $order->customer_district }}</td></tr>
        <tr><td>COD Amount</td><td>LKR {{ number_format($order->cod_amount, 2) }}</td></tr>
        @if($order->waybill_number)
        <tr><td>Waybill</td><td>{{ $order->waybill_number }}</td></tr>
        @endif
        <tr><td>Updated</td><td>{{ now()->format('d M Y, H:i') }}</td></tr>
      </table>
    </div>

    @if($note)
    <div class="note-box">
      <strong>Note:</strong> {{ $note }}
    </div>
    @endif

    @if($newStatus === 'delivered')
    <p>🎉 Great news! Your order has been successfully delivered. COD amount will be remitted as per schedule.</p>
    @elseif($newStatus === 'returned')
    <p>Your order has been returned. Please check your dashboard for details and next steps.</p>
    @elseif($newStatus === 'cancelled')
    <p>Your order has been cancelled and any applicable credits have been refunded to your account.</p>
    @endif

    <p>Log in to your dashboard to view full order details and history.</p>
    <p>Thank you,<br><strong>DeliverLK Team</strong></p>
  </div>
  <div class="footer">DeliverLK · COD Logistics Platform · Sri Lanka<br>This is an automated notification — please do not reply.</div>
</div>
</body>
</html>
