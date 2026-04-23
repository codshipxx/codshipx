<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\Log;
use League\Csv\Reader;

class OrdersCsvSeeder extends Seeder
{
    public function run(): void
    {

        // Use the provided Captain Ceylon (Pvt) Ltd.csv
        $csvPath = base_path('Captain Ceylon (Pvt) Ltd.csv');
        if (!file_exists($csvPath)) {
            echo "CSV file not found: $csvPath\n";
            return;
        }

        $csv = Reader::createFromPath($csvPath, 'r');
        $csv->setHeaderOffset(0);
        $records = $csv->getRecords();

        $rowCount = 0;
        echo "Starting to process CSV records...\n";

        foreach ($records as $row) {
            $rowCount++;
            if ($rowCount % 100 == 0) {
                echo "Processed $rowCount records...\n";
            }
            // Map CSV status to valid ENUM value
            $statusMap = [
                'Dispatch to Deliver' => 'dispatched',
                'Dispatch to Destination' => 'dispatched',
                'Dispatch' => 'dispatched',
                'Dispatched' => 'dispatched',
                'Delivered' => 'delivered',
                'Reschedule' => 'pending',
                'Return' => 'returned',
                'New' => 'pending',
                'Failed' => 'failed',
                'Cancelled' => 'cancelled',
            ];
            $csvStatus = trim($row['ORDER_STATUS'] ?? '');
            $status = $statusMap[$csvStatus] ?? strtolower($csvStatus);
            $allowedStatuses = [
                'pending', 'confirmed', 'dispatched', 'in_transit', 'out_for_delivery',
                'delivered', 'failed', 'returned', 'cancelled'
            ];
            if (!in_array($status, $allowedStatuses)) {
                $status = 'pending';
            }

            // Generate a random waybill number (before dispatch)
            $waybill_number = 'WB' . strtoupper(bin2hex(random_bytes(6)));

            DB::table('orders')->updateOrInsert(
                [
                    'order_number' => $waybill_number,
                ],
                [
                    'seller_id' => 1,
                    'product_name' => 'Power Ultimate Fly Control Solution - 500ml',
                    'quantity' => (int) (preg_match('/Qty: (\d+)/', $row['TOTAL_ORDERS'], $m) ? $m[1] : 1),
                    'cod_amount' => (float) (preg_match('/Total: ([\d.]+)/', $row['TOTAL_ORDERS'], $m) ? $m[1] : 0),
                    'delivery_charge' => 0,
                    'return_charges' => 0,
                    'payment_type' => 'cod',
                    'status' => $status,
                    'payment_status' => 'not_paid',
                    'is_fake' => 0,
                    'is_draft' => 0,
                    'is_bulk' => 0,
                    'customer_name' => $row['CUSTOMER_NAME'] ?? '',
                    'customer_phone' => $row['CUSTOMER_PHONE_1'] ?? '',
                    'customer_phone_2' => $row['CUSTOMER_PHONE_2'] ?? null,
                    'customer_address' => $row['ORDER_ADDRESS'] ?? '',
                    'customer_city' => $row['CITY_NAME'] ?? '',
                    'customer_district' => $row['DISCTRICT_NAME'] ?? '',
                    'lead_source' => $row['LEAD_SOURCE'] ?? null,
                    'waybill_number' => $waybill_number,
                    'created_at' => $row['CREATED_DATE'] ?? now(),
                    'updated_at' => now(),
                ]
            );
        }
        echo "Finished processing $rowCount records.\n";
        echo "Orders table seeded from CSV.\n";
    }
}
