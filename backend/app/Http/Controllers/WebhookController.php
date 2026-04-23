<?php

namespace App\Http\Controllers;

use App\Mail\OrderStatusMail;
use App\Models\Order;
use App\Models\OrderStatusLog;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;

class WebhookController extends Controller
{
    /**
     * Handle incoming delivery status webhook from courier.
     *
     * Couriers POST to: POST /api/webhook/courier
     * Secured via X-Webhook-Secret header matching COURIER_WEBHOOK_SECRET env var.
     */
    public function courierStatus(Request $request): JsonResponse
    {
        // Verify webhook secret if configured
        $secret = config('cod.courier_webhook_secret');
        if ($secret) {
            $receivedSecret = $request->header('X-Webhook-Secret')
                           ?? $request->header('Authorization');

            if (!$receivedSecret) {
                $receivedSecret = $request->query('secret')
                    ?? $request->input('secret');
            }

            // Strip "Bearer " prefix if present
            $receivedSecret = str_replace('Bearer ', '', $receivedSecret ?? '');

            if ($receivedSecret !== $secret) {
                Log::warning('Courier webhook: invalid secret received');
                return response()->json(['error' => 'Unauthorized'], 401);
            }
        }

        $payload = $request->all();
        Log::info('Courier webhook received', $payload);

        // Normalize fields — different couriers use different keys
        $waybillNumber = $payload['waybill_id']
                      ?? $payload['waybill_number']
                      ?? $payload['tracking_id']
                      ?? $payload['order_id']
                      ?? null;

        $rawStatus = $payload['status']
                  ?? $payload['current_status']
                  ?? $payload['delivery_status']
                  ?? $payload['event']
                  ?? null;

        $note = $payload['note']
             ?? $payload['remarks']
             ?? $payload['reason']
             ?? 'Status updated via courier webhook';

        $lastUpdateTime = $payload['last_update_time']
            ?? $payload['updated_at']
            ?? null;

        if (!$waybillNumber || !$rawStatus) {
            Log::warning('Courier webhook: missing waybill_number or status', $payload);
            return response()->json(['error' => 'waybill_number and status are required'], 422);
        }

        [$newStatus, $extendedStatus] = $this->mapCourierStatus($rawStatus);

        if (!$newStatus) {
            Log::warning("Courier webhook: unknown status [{$rawStatus}]");
            // Still return 200 so courier doesn't keep retrying
            return response()->json(['message' => 'Status not recognized, ignored.']);
        }

        // Find the order by waybill number or courier waybill id
        $order = Order::where('waybill_number', $waybillNumber)
            ->orWhere('courier_waybill_id', $waybillNumber)
            ->first();

        if (!$order) {
            Log::warning("Courier webhook: order not found for waybill [{$waybillNumber}]");
            return response()->json(['message' => 'Order not found, ignored.']);
        }

        // Skip if status is already the same (idempotent)
        if ($order->status === $newStatus) {
            return response()->json(['message' => 'Status unchanged.']);
        }

        $from = $order->status;
        $orderUpdate = ['status' => $newStatus];

        if ($extendedStatus) {
            $orderUpdate['order_status_extended'] = $extendedStatus;
        }

        if ($lastUpdateTime) {
            $note .= ' | Courier update time: ' . $lastUpdateTime;
        }

        $order->update($orderUpdate);

        OrderStatusLog::create([
            'order_id'    => $order->id,
            'from_status' => $from,
            'to_status'   => $newStatus,
            'note'        => $note,
            'changed_by'  => null,
            'source'      => 'courier_webhook',
        ]);

        // Email the seller
        try {
            $seller = $order->seller;
            if ($seller && $seller->email) {
                Mail::to($seller->email)->send(new OrderStatusMail($order->fresh(), $newStatus, $note));
            }
        } catch (\Exception $e) {
            Log::warning('Webhook order status email failed: ' . $e->getMessage());
        }

        Log::info("Courier webhook: order #{$order->order_number} updated from {$from} → {$newStatus}");

        return response()->json(['message' => 'Status updated successfully.', 'order_number' => $order->order_number]);
    }

    /**
     * Test endpoint to verify webhook is reachable (GET).
     */
    public function test(): JsonResponse
    {
        return response()->json([
            'status'  => 'ok',
            'message' => 'DeliverLK courier webhook endpoint is active.',
            'url'     => url('/api/webhook/courier'),
        ]);
    }

    private function mapCourierStatus(string $rawStatus): array
    {
        $normalized = strtolower(trim(preg_replace('/[^a-z0-9]+/i', '_', $rawStatus), '_'));

        $map = [
            'waiting' => ['pending', null],
            'waiting_parcel' => ['pending', null],
            'pickup' => ['dispatched', null],
            'pickup_parcel' => ['dispatched', null],
            'picked_up' => ['dispatched', null],
            'processing' => ['pending', null],
            'processing_parcel' => ['pending', null],
            'transferred' => ['dispatched', null],
            'transferred_parcel' => ['dispatched', null],
            'dispatch' => ['dispatched', null],
            'dispatched' => ['dispatched', null],
            'in_transit' => ['in_transit', null],
            'out_for_delivery' => ['out_for_delivery', null],
            'delivered' => ['delivered', null],
            'return' => ['returned', null],
            'return_parcel' => ['returned', null],
            'returned' => ['returned', null],
            'return_transferred' => ['returned', 'return_received'],
            'return_transferred_parcel' => ['returned', 'return_received'],
            'return_complete' => ['returned', 'return_received'],
            'return_handover_complete' => ['returned', 'return_received'],
            'failed' => ['returned', null],
            'exchange' => ['returned', 'exchange'],
            'exchanged' => ['returned', 'exchange'],
            'exchange_return_parcel' => ['returned', 'exchange'],
            'reschedule' => ['pending', 'rescheduled'],
            'reschedule_parcel' => ['pending', 'rescheduled'],
            'date_changed' => ['pending', 'date_changed'],
            'rearrange' => ['pending', 'rearranged'],
            'rearrange_parcel' => ['pending', 'rearranged'],
            'removed' => ['cancelled', null],
            'removed_parcel' => ['cancelled', null],
            'cancelled' => ['cancelled', null],
        ];

        return $map[$normalized] ?? [null, null];
    }
}
