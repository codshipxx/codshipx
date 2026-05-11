<?php

require_once 'vendor/autoload.php';

use App\Models\CourierWebhookEvent;
use App\Models\Order;

echo "=== CHECKING MORE WEBHOOK SAMPLES ===\n";
$events = CourierWebhookEvent::where('decision', 'order_not_found')->limit(3)->get(['waybill_number', 'raw_status', 'payload']);
$events->each(function($event, $index) {
    echo "--- Webhook " . ($index + 1) . " ---\n";
    echo "Waybill: {$event->waybill_number}, Status: {$event->raw_status}\n";
    echo "Payload keys: " . implode(', ', array_keys($event->payload)) . "\n";
    echo "Full payload: " . json_encode($event->payload, JSON_PRETTY_PRINT) . "\n\n";
});

echo "=== CHECKING IF WAYBILL NUMBERS EXIST IN ANY ORDERS ===\n";
$webhookWaybills = CourierWebhookEvent::where('decision', 'order_not_found')->pluck('waybill_number')->take(5)->toArray();
foreach($webhookWaybills as $waybill) {
    $order = Order::where('waybill_number', $waybill)->orWhere('courier_waybill_id', $waybill)->first(['id', 'order_number', 'seller_id', 'waybill_number']);
    if($order) {
        echo "Found order for webhook waybill $waybill: Order {$order->order_number} (seller_id: {$order->seller_id})\n";
    } else {
        echo "No order found for webhook waybill $waybill\n";
    }
}