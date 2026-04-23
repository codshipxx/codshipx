<?php

namespace App\Http\Controllers\Seller;

use App\Http\Controllers\Controller;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\OrderStatusLog;
use App\Services\CreditService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Validator;

class BulkOrderController extends Controller
{
    public function __construct(private CreditService $creditService) {}

    /**
     * Download the CSV template.
     */
    public function template(): \Symfony\Component\HttpFoundation\StreamedResponse
    {
        $headers = [
            'Content-Type'        => 'text/csv',
            'Content-Disposition' => 'attachment; filename="bulk_order_template.csv"',
        ];

        $columns = [
            'customer_name', 'customer_phone', 'customer_phone_2',
            'customer_address', 'customer_city', 'customer_district',
            'product_name', 'quantity', 'cod_amount',
            'delivery_charge', 'return_charges', 'weight',
            'waybill_number', 'order_number', 'lead_source', 'seller_note',
        ];

        return response()->streamDownload(function () use ($columns) {
            $fp = fopen('php://output', 'w');
            fputcsv($fp, $columns);
            // Sample row
            fputcsv($fp, [
                'John Perera', '0771234567', '0112345678',
                '123 Main St, Colombo', 'Colombo', 'Colombo',
                'My Product', '1', '2500',
                '350', '200', '0.5',
                '', '', 'Facebook', '',
            ]);
            fclose($fp);
        }, 'bulk_order_template.csv', $headers);
    }

    /**
     * Upload and validate a CSV file of orders (preview mode — no save yet).
     */
    public function upload(Request $request): JsonResponse
    {
        $request->validate([
            'file'        => 'required|file|mimes:csv,txt|max:2048',
            'deliver_id'  => 'nullable|string|max:100',
            'lead_source' => 'nullable|string|max:100',
        ]);

        $seller = $request->user();
        $rows   = [];
        $errors = [];

        $fp   = fopen($request->file('file')->getRealPath(), 'r');
        $header = fgetcsv($fp);  // skip header

        $lineNum = 1;
        while (($row = fgetcsv($fp)) !== false) {
            $lineNum++;
            if (count($row) < 9) {
                $errors[$lineNum] = 'Not enough columns';
                continue;
            }

            [$custName, $phone1, $phone2, $address, $city, $district,
             $productName, $qty, $codAmt,
             $delivCharge, $returnCharge, $weight,
             $waybillNum, $orderNum, $leadSrc, $note] = array_pad($row, 16, '');

            $v = Validator::make([
                'customer_name'    => trim($custName),
                'customer_phone'   => trim($phone1),
                'customer_address' => trim($address),
                'customer_city'    => trim($city),
                'customer_district'=> trim($district),
                'product_name'     => trim($productName),
                'quantity'         => trim($qty),
                'cod_amount'       => trim($codAmt),
            ], [
                'customer_name'     => 'required|string',
                'customer_phone'    => 'required|string',
                'customer_address'  => 'required|string',
                'customer_city'     => 'required|string',
                'customer_district' => 'required|string',
                'product_name'      => 'required|string',
                'quantity'          => 'required|integer|min:1',
                'cod_amount'        => 'required|numeric|min:0',
            ]);

            $rowData = [
                'customer_name'         => trim($custName),
                'customer_phone'        => trim($phone1),
                'customer_phone_2'      => trim($phone2) ?: null,
                'customer_address'      => trim($address),
                'customer_city'         => trim($city),
                'customer_district'     => trim($district),
                'product_name'          => trim($productName),
                'quantity'              => (int) trim($qty),
                'cod_amount'            => (float) trim($codAmt),
                'delivery_charge'       => (float) trim($delivCharge),
                'return_charges'        => (float) trim($returnCharge),
                'weight'                => $weight !== '' ? (float) trim($weight) : null,
                'waybill_number'        => trim($waybillNum) ?: null,
                'order_number_custom'   => trim($orderNum) ?: null,
                'lead_source'           => trim($leadSrc) ?: $request->lead_source,
                'seller_note'           => trim($note) ?: null,
                'deliver_id'            => $request->deliver_id,
                'line'                  => $lineNum,
                'errors'                => $v->fails() ? implode(', ', $v->errors()->all()) : null,
            ];

            $rows[] = $rowData;
        }
        fclose($fp);

        return response()->json([
            'rows'        => $rows,
            'total'       => count($rows),
            'valid'        => collect($rows)->whereNull('errors')->count(),
            'invalid'     => collect($rows)->whereNotNull('errors')->count(),
        ]);
    }

    /**
     * Confirm and save previewed bulk orders.
     */
    public function confirm(Request $request): JsonResponse
    {
        $request->validate([
            'rows' => 'required|array|min:1',
        ]);

        $seller = $request->user();
        $validRows = collect($request->rows)->whereNull('errors');

        if ($validRows->isEmpty()) {
            return response()->json(['message' => 'No valid rows to import.'], 422);
        }

        if ($seller->credit->balance < $validRows->count()) {
            return response()->json([
                'message' => "Insufficient credits. Need {$validRows->count()}, have {$seller->credit->balance}.",
            ], 402);
        }

        $created = 0;
        DB::transaction(function () use ($seller, $validRows, &$created) {
            foreach ($validRows as $row) {
                $orderNumber = Order::generateOrderNumber();

                $this->creditService->deductForOrder($seller, $orderNumber);

                $order = Order::create([
                    'order_number'      => $orderNumber,
                    'waybill_number'    => $row['waybill_number'] ?? null,
                    'seller_id'         => $seller->id,
                    'customer_name'     => $row['customer_name'],
                    'customer_phone'    => $row['customer_phone'],
                    'customer_phone_2'  => $row['customer_phone_2'] ?? null,
                    'customer_address'  => $row['customer_address'],
                    'customer_city'     => $row['customer_city'],
                    'customer_district' => $row['customer_district'],
                    'product_name'      => $row['product_name'],
                    'quantity'          => $row['quantity'],
                    'cod_amount'        => $row['cod_amount'],
                    'delivery_charge'   => $row['delivery_charge'] ?? 0,
                    'return_charges'    => $row['return_charges'] ?? 0,
                    'weight'            => $row['weight'] ?? null,
                    'deliver_id'        => $row['deliver_id'] ?? null,
                    'lead_source'       => $row['lead_source'] ?? null,
                    'seller_note'       => $row['seller_note'] ?? null,
                    'status'            => 'pending',
                    'is_bulk'           => true,
                ]);

                OrderStatusLog::create([
                    'order_id'   => $order->id,
                    'to_status'  => 'pending',
                    'note'       => 'Created via bulk upload',
                    'changed_by' => $seller->id,
                    'source'     => 'bulk',
                ]);

                $created++;
            }
        });

        return response()->json([
            'message' => "{$created} orders created successfully.",
            'created' => $created,
        ]);
    }
}
