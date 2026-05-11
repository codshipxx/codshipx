<?php

namespace App\Services;

use App\Http\Controllers\WebhookController;
use App\Models\CourierWebhookEvent;
use App\Models\Order;
use App\Models\Waybill;
use Illuminate\Http\Request;

class CourierWebhookReplayService
{
    public function replay(int $limit = 100, ?string $waybill = null): array
    {
        $events = CourierWebhookEvent::query()
            ->where('decision', 'order_not_found')
            ->whereNotNull('waybill_number')
            ->whereNotNull('raw_status')
            ->when($waybill, fn ($query) => $query->where('waybill_number', $waybill))
            ->orderBy('created_at')
            ->limit(max(1, $limit))
            ->get();

        $summary = [
            'processed' => 0,
            'replayed' => 0,
            'still_missing' => 0,
            'failed' => 0,
        ];

        foreach ($events as $event) {
            $summary['processed']++;

            try {
                $payload = is_array($event->payload) ? $event->payload : [];
                $payload['waybill_id'] = $payload['waybill_id'] ?? $event->waybill_number;
                $payload['current_status'] = $payload['current_status'] ?? $payload['status'] ?? $event->raw_status;
                $payload['secret'] = $payload['secret'] ?? config('cod.courier_webhook_secret');

                $request = Request::create('/api/webhook/courier', 'POST', $payload);
                $response = app(WebhookController::class)->courierStatus($request);
                $body = $response->getData(true);

                if (($body['message'] ?? null) === 'Order not found, ignored.') {
                    $summary['still_missing']++;
                    continue;
                }

                $matchedOrder = $this->findOrderByWaybill((string) $event->waybill_number);
                $event->update([
                    'order_id' => $matchedOrder?->id,
                    'decision' => 'replayed_after_mapping',
                    'note' => 'Historical webhook replayed after waybill mapping backfill',
                ]);

                $summary['replayed']++;
            } catch (\Throwable) {
                $summary['failed']++;
            }
        }

        return $summary;
    }

    private function findOrderByWaybill(string $waybillNumber): ?Order
    {
        $order = Order::query()
            ->where('waybill_number', $waybillNumber)
            ->orWhere('courier_waybill_id', $waybillNumber)
            ->orWhere('order_number', $waybillNumber)
            ->first();

        if ($order) {
            return $order;
        }

        $waybill = Waybill::query()->where('waybill_number', $waybillNumber)->first();
        return $waybill ? Order::find($waybill->order_id) : null;
    }
}