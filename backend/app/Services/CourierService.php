<?php

namespace App\Services;

use App\Models\Order;
use App\Models\SellerCourierAccount;
use App\Models\Waybill;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class CourierService
{
    private string $driver;

    public function __construct()
    {
        $this->driver = config('cod.courier_driver', 'mock');
    }

    /**
     * Send order to courier API and generate waybill.
     */
    public function createShipment(Order $order): Waybill
    {
        return $this->syncShipment($order);
    }

    public function syncShipment(Order $order): Waybill
    {
        $courierData = match ($this->driver) {
            'fardar'   => $this->sendToFardar($order),
            'presto'   => $this->sendToPresto($order),
            'kapruka'  => $this->sendToKapruka($order),
            'custom'   => $this->sendToCustom($order),
            default    => $this->mockShipment($order),
        };

        $waybillNumber = $courierData['waybill_id'] ?? 'WB-' . strtoupper(Str::random(10));

        // Update order with courier info
        $order->update([
            'waybill_number'        => $waybillNumber,
            'courier_waybill_id'   => $waybillNumber,
            'courier_tracking_url' => $courierData['tracking_url'] ?? null,
            'courier_name'         => $courierData['courier_name'] ?? $this->driver,
        ]);

        // Generate PDF waybill
        $pdfPath = $this->generateWaybillPdf($order, $waybillNumber);

        return Waybill::updateOrCreate(
            ['order_id' => $order->id],
            [
                'waybill_number'   => $waybillNumber,
                'pdf_path'         => $pdfPath,
                'barcode'          => $waybillNumber,
                'courier_response' => $courierData,
                'generated_at'     => now(),
            ]
        );
    }

    /**
     * Generate PDF waybill using DomPDF.
     */
    public function generateWaybillPdf(Order $order, string $waybillNumber): string
    {
        $pdf = Pdf::loadView('pdf.waybill', [
            'order'          => $order,
            'waybill_number' => $waybillNumber,
            'seller'         => $order->seller,
            'generated_at'   => now()->format('d M Y H:i'),
        ])->setPaper('A6', 'portrait');

        $filename = "waybills/{$waybillNumber}.pdf";
        Storage::put($filename, $pdf->output());

        return $filename;
    }

    private function mockShipment(Order $order): array
    {
        return [
            'waybill_id'   => 'MOCK-' . strtoupper(Str::random(8)),
            'tracking_url' => 'https://track.example.com/' . $order->order_number,
            'courier_name' => 'MockCourier',
            'status'       => 'created',
        ];
    }

    private function sendToPresto(Order $order): array
    {
        $response = Http::withToken(config('cod.courier_api_key'))
            ->post(config('cod.courier_api_url') . '/shipments', [
                'reference'    => $order->order_number,
                'name'         => $order->customer_name,
                'phone'        => $order->customer_phone,
                'address'      => $order->customer_address,
                'city'         => $order->customer_city,
                'cod_amount'   => $order->cod_amount,
                'description'  => $order->product_name,
            ]);

        return $response->json();
    }

    private function sendToKapruka(Order $order): array
    {
        $response = Http::withHeaders([
            'X-API-Key' => config('cod.courier_api_key'),
        ])->post(config('cod.courier_api_url') . '/create-shipment', [
            'consignee_name'    => $order->customer_name,
            'consignee_mobile'  => $order->customer_phone,
            'consignee_address' => $order->customer_address,
            'cod_value'         => $order->cod_amount,
            'item_description'  => $order->product_name,
        ]);

        return $response->json();
    }

    private function sendToCustom(Order $order): array
    {
        $response = Http::withToken(config('cod.courier_api_key'))
            ->post(config('cod.courier_api_url') . '/orders', [
                'order_ref'   => $order->order_number,
                'recipient'   => [
                    'name'    => $order->customer_name,
                    'phone'   => $order->customer_phone,
                    'address' => $order->customer_address,
                    'city'    => $order->customer_city,
                ],
                'cod'         => $order->cod_amount,
                'item'        => $order->product_name,
            ]);

        return $response->json();
    }

    private function sendToFardar(Order $order): array
    {
        $order->loadMissing('seller.courierAccount');

        /** @var SellerCourierAccount|null $account */
        $account = $order->seller?->courierAccount;

        if (!$account || !$account->is_active) {
            throw new \RuntimeException('Fardar courier credentials are not configured for this seller.');
        }

        $payload = [
            'client_id' => trim($account->client_id),
            'api_key' => trim($account->api_key),
            'order_id' => $order->order_number,
            'parcel_weight' => (string) max((float) ($order->weight ?? 1), 1),
            'parcel_description' => $order->product_description ?: $order->product_name,
            'recipient_name' => $order->customer_name,
            'recipient_contact_1' => $this->normalizeSriLankanPhone($order->customer_phone),
            'recipient_contact_2' => $order->customer_alt_phone ? $this->normalizeSriLankanPhone($order->customer_alt_phone) : '',
            'recipient_address' => $order->customer_address,
            'recipient_city' => $order->customer_city,
            'amount' => (string) (int) round((float) $order->cod_amount),
            'exchange' => $order->order_status_extended === 'exchange' ? '1' : '0',
        ];

        $hasExistingWaybill = !empty($order->waybill_number);
        $endpoint = $hasExistingWaybill
            ? 'https://www.fdedomestic.com/api/parcel/existing_waybill_api_v1.php'
            : 'https://www.fdedomestic.com/api/parcel/new_api_v1.php';

        if ($hasExistingWaybill) {
            $payload['waybill_id'] = $order->waybill_number;
        }

        $response = Http::asForm()->post($endpoint, $payload);
        $body = $response->json();

        if (!is_array($body)) {
            throw new \RuntimeException('Invalid Fardar response: ' . $response->body());
        }

        if ((int) ($body['status'] ?? 0) !== 200) {
            throw new \RuntimeException('Fardar request failed with status ' . ($body['status'] ?? 'unknown'));
        }

        return [
            'waybill_id' => $body['waybill_no'] ?? ($payload['waybill_id'] ?? null),
            'tracking_url' => null,
            'courier_name' => $account->courier_name,
            'status' => 'created',
            'raw_response' => $body,
        ];
    }

    private function normalizeSriLankanPhone(?string $phone): string
    {
        $normalized = preg_replace('/\D+/', '', (string) $phone);

        if (str_starts_with($normalized, '94') && strlen($normalized) === 11) {
            return $normalized;
        }

        if (str_starts_with($normalized, '0') && strlen($normalized) === 10) {
            return $normalized;
        }

        return $normalized;
    }
}
