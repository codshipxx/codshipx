<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Order;
use App\Services\SellerScoringService;
use App\Services\CourierService;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\Request;

class OrderController extends Controller
{
    public function __construct(
        private SellerScoringService $scoring,
        private CourierService $courierService
    ) {}

    /**
     * All orders across platform with filters.
     */
    public function index(Request $request)
    {
        $orders = Order::with(['seller:id,name,business_name'])
            ->when($request->search, fn ($q) => $q
                ->where('order_number', 'like', "%{$request->search}%")
                ->orWhere('customer_name', 'like', "%{$request->search}%")
                ->orWhere('customer_phone', 'like', "%{$request->search}%"))
            ->when($request->status, fn ($q) => $q->where('status', $request->status))
            ->when($request->seller_id, fn ($q) => $q->where('seller_id', $request->seller_id))
            ->latest()
            ->paginate(20);

        return response()->json($orders);
    }

    /**
     * Update order status (admin override).
     */
    public function show(string $id)
    {
        $query = Order::with([
            'seller:id,name,business_name,mobile,email',
            'waybill',
            'items',
            'statusLogs',
        ]);

        $order = $query->where(function ($q) use ($id) {
            if (ctype_digit($id)) {
                $q->where('id', (int) $id);
            }

            $q->orWhere('order_number', $id)
              ->orWhere('waybill_number', $id)
              ->orWhere('courier_waybill_id', $id);

            // Allow passing numeric suffix like 750015 to match COD-YYYY-750015
            if (ctype_digit($id)) {
                $q->orWhere('order_number', 'like', "%{$id}");
            }
        })->firstOrFail();

        $order->courier_name = $order->courier_name
            ?: $order->deliver_name
            ?: data_get($order, 'waybill.courier_name')
            ?: data_get($order, 'waybill.deliver_name')
            ?: data_get($order, 'waybill.deliver_company');

        return response()->json($order);
    }

    public function webhookEvents(string $id)
    {
        $query = Order::query();

        $order = $query->where(function ($q) use ($id) {
            if (ctype_digit($id)) {
                $q->where('id', (int) $id);
            }

            $q->orWhere('order_number', $id)
              ->orWhere('waybill_number', $id)
              ->orWhere('courier_waybill_id', $id);

            if (ctype_digit($id)) {
                $q->orWhere('order_number', 'like', "%{$id}");
            }
        })->firstOrFail();

        $events = $order->webhookEvents()
            ->select([
                'id',
                'order_id',
                'waybill_number',
                'raw_status',
                'mapped_status',
                'mapped_extended_status',
                'decision',
                'note',
                'payload',
                'headers',
                'received_at',
                'created_at',
            ])
            ->limit(50)
            ->get();

        return response()->json($events);
    }

    /**
     * Update order status (admin override).
     */
    public function updateStatus(Request $request, int $id)
    {
        $request->validate([
            'status' => 'required|in:pending,dispatched,in_transit,out_for_delivery,delivered,returned,cancelled,fake_reported,return_received,exchange,exchange_received,warranty,warranty_received',
            'note'   => 'nullable|string|max:500',
        ]);

        $order = Order::with(['seller.courierAccount', 'waybill'])->findOrFail($id);
        $from  = $order->status;

        $targetStatus = (string) $request->status;
        $isDispatchOrDeliveredTarget = in_array($targetStatus, ['dispatched', 'in_transit', 'out_for_delivery', 'delivered'], true);

        $courierName = strtolower((string) ($order->seller?->courierAccount?->courier_name ?? ''));
        $isFardarSeller = (bool) ($order->seller?->courierAccount?->is_active)
            && ($courierName === 'fardar' || str_contains($courierName, 'fardar'));

        $orderWaybill = trim((string) ($order->waybill_number ?? ''));
        $orderCourierWaybill = trim((string) ($order->courier_waybill_id ?? ''));
        $relatedWaybill = trim((string) ($order->waybill?->waybill_number ?? ''));
        $hasWaybill = ($orderWaybill !== '' || $orderCourierWaybill !== '' || $relatedWaybill !== '');

        if ($isFardarSeller && $isDispatchOrDeliveredTarget && !$hasWaybill) {
            return response()->json([
                'message' => 'Cannot set this status for a Fardar seller without a waybill. Dispatch through courier sync first.',
            ], 422);
        }

        $updates = ['status' => $request->status];
        // Map extended statuses
        if (in_array($request->status, ['return_received', 'exchange', 'exchange_received', 'warranty', 'warranty_received'])) {
            $updates['order_status_extended'] = $request->status;
            $updates['status'] = match($request->status) {
                'return_received'   => 'returned',
                'exchange'          => 'returned',
                'exchange_received' => 'returned',
                'warranty'          => 'returned',
                'warranty_received' => 'returned',
                default             => $request->status,
            };
        }

        $order->update($updates);

        // Log status change
        \App\Models\OrderStatusLog::create([
            'order_id'    => $order->id,
            'from_status' => $from,
            'to_status'   => $request->status,
            'changed_by'  => auth()->id(),
            'source'      => 'admin',
            'note'        => $request->note,
        ]);

        // Recalculate seller score on terminal statuses
        if (in_array($request->status, ['delivered', 'returned', 'fake_reported'])) {
            $this->scoring->recalculate($order->seller_id);
        }

        return response()->json(['message' => 'Status updated', 'order' => $order]);
    }

    /**
     * Mark order as fake — penalises seller score.
     */
    public function markFake(int $id)
    {
        $order = Order::findOrFail($id);
        $order->update(['status' => 'fake_reported', 'is_fake' => true]);

        $order->statusLogs()->create([
            'status'     => 'fake_reported',
            'changed_by' => auth()->id(),
            'source'     => 'admin',
        ]);

        $this->scoring->recalculate($order->seller_id);

        return response()->json(['message' => 'Order marked as fake. Seller score updated.']);
    }

    public function downloadWaybill(int $id)
    {
        $order = Order::with(['waybill', 'seller', 'items'])->findOrFail($id);

        if (!$order->waybill) {
            return response()->json(['message' => 'Waybill is available after dispatch sync.'], 422);
        }

        $waybill = $order->waybill;

        $isUsable = function (?string $v): bool {
            if (!is_string($v) || trim($v) === '') return false;
            $v = trim($v);
            if (preg_match('/^api-+$/i', $v)) return false;
            return strlen(preg_replace('/[-_\s]+/', '', $v)) >= 4;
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

        $freshOrder = $order->fresh(['waybill', 'seller', 'items']);
        $waybillPaper = [0, 0, 283.46, 425.20]; // 100mm x 150mm

        $pdf = Pdf::loadView('waybill', [
            'order'          => $freshOrder,
            'waybill'        => $freshOrder->waybill,
            'barcode_value'  => $resolvedBarcode ?: ($order->waybill_number ?? 'UNKNOWN'),
            'waybill_number' => $resolvedBarcode ?: ($order->waybill_number ?? 'UNKNOWN'),
        ])->setPaper($waybillPaper, 'portrait');

        return $pdf->download("waybill-{$order->order_number}.pdf");
    }
}
