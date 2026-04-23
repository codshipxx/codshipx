<?php

namespace App\Http\Controllers\Seller;

use App\Http\Controllers\Controller;
use App\Models\CreditTransaction;
use App\Models\InventoryReturn;
use App\Models\Order;
use App\Services\CreditService;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class InventoryReturnController extends Controller
{
    public function __construct(private CreditService $creditService) {}

    public function index(Request $request): JsonResponse
    {
        $returns = InventoryReturn::where('seller_id', $request->user()->id)
            ->with('order:id,order_number,customer_name,customer_phone,status,product_name')
            ->orderByDesc('created_at')
            ->paginate(20);

        return response()->json($returns);
    }

    /**
     * Verify a waybill against Fardar API — checks if it is a return.
     */
    public function verifyWaybill(Request $request): JsonResponse
    {
        $data   = $request->validate(['waybill_id' => 'required|string|max:50']);
        $seller = $request->user();

        // Check waybill belongs to this seller
        $order = Order::where('seller_id', $seller->id)
            ->where(function ($q) use ($data) {
                $q->where('waybill_number', $data['waybill_id'])
                  ->orWhere('courier_waybill_id', $data['waybill_id']);
            })
            ->first();

        if (!$order) {
            return response()->json([
                'verified' => false,
                'message'  => 'Waybill not found in your orders.',
            ], 404);
        }

        $account = $seller->courierAccount;

        if (!$account || !$account->is_active) {
            // No courier account — allow manual return without Fardar check
            return response()->json([
                'verified'      => true,
                'is_return'     => true,
                'fardar_status' => 'manual',
                'message'       => 'No courier account configured. Manual return allowed.',
                'order'         => $this->orderSummary($order),
            ]);
        }

        try {
            $response = Http::timeout(10)->asForm()->post(
                'https://www.fdedomestic.com/api/parcel/track_api_v1.php',
                [
                    'client_id'  => trim($account->client_id),
                    'api_key'    => trim($account->api_key),
                    'waybill_id' => $data['waybill_id'],
                ]
            );

            $body = $response->json();
            Log::info('Fardar waybill verify', ['waybill' => $data['waybill_id'], 'body' => $body]);

            if (!is_array($body) || (int)($body['status'] ?? 0) !== 200) {
                return response()->json([
                    'verified'      => false,
                    'is_return'     => false,
                    'fardar_status' => null,
                    'message'       => 'Fardar could not verify this waybill: ' . ($body['message'] ?? 'Unknown error'),
                    'order'         => $this->orderSummary($order),
                ]);
            }

            $fardarStatus = strtolower($body['parcel_status'] ?? $body['status_name'] ?? '');
            $isReturn     = in_array($fardarStatus, [
                'returned', 'return', 'rts', 'return to sender', 'returned to sender',
                'return to origin', 'rto',
            ]);

            return response()->json([
                'verified'      => true,
                'is_return'     => $isReturn,
                'fardar_status' => $fardarStatus,
                'message'       => $isReturn
                    ? 'Confirmed return from Fardar. You can proceed.'
                    : "Fardar status is \"{$fardarStatus}\" — not a return yet.",
                'order'         => $this->orderSummary($order),
            ]);
        } catch (\Throwable $e) {
            Log::error('Fardar verify failed: ' . $e->getMessage());
            return response()->json([
                'verified'      => false,
                'is_return'     => false,
                'fardar_status' => null,
                'message'       => 'Fardar API error: ' . $e->getMessage(),
                'order'         => $this->orderSummary($order),
            ]);
        }
    }

    public function store(Request $request): JsonResponse
    {
        $data   = $request->validate([
            'order_id'        => 'nullable|integer',
            'waybill_id'      => 'nullable|string|max:50',
            'item_code'       => 'nullable|string|max:50',
            'item_name'       => 'nullable|string|max:200',
            'quantity'        => 'required|integer|min:1',
            'returned_date'   => 'nullable|date',
            'type'            => 'nullable|in:return,exchange',
            'note'            => 'nullable|string|max:300',
            'fardar_verified' => 'nullable|boolean',
        ]);

        $seller = $request->user();

        // If waybill provided, verify it belongs to this seller
        $order = null;
        if (!empty($data['waybill_id'])) {
            $order = Order::where('seller_id', $seller->id)
                ->where(function ($q) use ($data) {
                    $q->where('waybill_number', $data['waybill_id'])
                      ->orWhere('courier_waybill_id', $data['waybill_id']);
                })
                ->first();

            if (!$order) {
                return response()->json(['message' => 'Waybill not found in your orders.'], 422);
            }

            if (empty($data['fardar_verified'])) {
                return response()->json([
                    'message'               => 'Please verify the waybill with Fardar before recording a return.',
                    'requires_verification' => true,
                ], 422);
            }
        }

        $return = InventoryReturn::create([
            'seller_id'     => $seller->id,
            'order_id'      => $order?->id ?? ($data['order_id'] ?? null),
            'waybill_id'    => $data['waybill_id'] ?? null,
            'item_code'     => $data['item_code'] ?? null,
            'item_name'     => $data['item_name'] ?? null,
            'quantity'      => $data['quantity'],
            'returned_date' => $data['returned_date'] ?? today()->toDateString(),
            'type'          => $data['type'] ?? 'return',
            'note'          => $data['note'] ?? null,
        ]);

        // Refund 1 credit for verified Fardar return (idempotent)
        $creditRefunded = false;
        if ($order && !empty($data['fardar_verified'])) {
            $alreadyRefunded = CreditTransaction::where('user_id', $seller->id)
                ->where('type', 'refund')
                ->where('reference', $order->order_number)
                ->exists();

            if (!$alreadyRefunded) {
                $this->creditService->refundCredit(
                    $seller,
                    $order->order_number,
                    "Credit refunded for return: waybill {$data['waybill_id']}"
                );
                $creditRefunded = true;

                if (!in_array($order->status, ['returned', 'cancelled'])) {
                    $order->update(['status' => 'returned', 'returned_at' => now()]);
                }
            }
        }

        return response()->json([
            'message'         => 'Return recorded.' . ($creditRefunded ? ' 1 credit refunded.' : ''),
            'return'          => $return->load('order'),
            'credit_refunded' => $creditRefunded,
        ], 201);
    }

    private function orderSummary(Order $order): array
    {
        return [
            'id'             => $order->id,
            'order_number'   => $order->order_number,
            'customer_name'  => $order->customer_name,
            'customer_phone' => $order->customer_phone,
            'status'         => $order->status,
            'product_name'   => $order->product_name,
            'cod_amount'     => $order->cod_amount,
        ];
    }
}
