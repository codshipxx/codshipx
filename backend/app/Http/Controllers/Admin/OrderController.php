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
    public function updateStatus(Request $request, int $id)
    {
        $request->validate([
            'status' => 'required|in:pending,dispatched,in_transit,out_for_delivery,delivered,returned,cancelled,fake_reported,return_received,exchange,exchange_received,warranty,warranty_received',
            'note'   => 'nullable|string|max:500',
        ]);

        $order = Order::findOrFail($id);
        $from  = $order->status;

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
            $waybill = $this->courierService->createShipment($order);
            $order->refresh()->load(['waybill', 'seller', 'items']);
            $order->setRelation('waybill', $waybill);
        }

        $pdf = Pdf::loadView('waybill', [
            'order' => $order->fresh(['waybill', 'seller', 'items']),
            'waybill' => $order->waybill,
        ])->setPaper('A6', 'portrait');

        return $pdf->download("waybill-{$order->order_number}.pdf");
    }
}
