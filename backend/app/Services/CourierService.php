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
        return $this->dispatchShipment($order);
    }

    /**
     * Courier sync is only allowed when seller is explicitly dispatching an order.
     */
    public function dispatchShipment(Order $order): Waybill
    {
        if (!in_array($order->status, ['pending', 'confirmed'], true)) {
            throw new \RuntimeException('Courier sync is allowed only for pending or confirmed orders during dispatch.');
        }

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

        $waybillNumber = $courierData['waybill_id'] ?? null;
        if ($this->driver === 'fardar') {
            if (!is_string($waybillNumber) || trim($waybillNumber) === '') {
                throw new \RuntimeException('Fardar response missing waybill number.');
            }
            $waybillNumber = trim($waybillNumber);
        } else {
            $waybillNumber = $waybillNumber ?: 'WB-' . strtoupper(Str::random(10));
        }

        $newOrderNumber = $this->driver === 'fardar'
            ? $this->resolveCourierOrderNumber($order, $courierData)
            : null;

        // Update order with courier info
        $orderUpdates = [
            'waybill_number'        => $waybillNumber,
            'courier_waybill_id'   => $waybillNumber,
            'courier_tracking_url' => $courierData['tracking_url'] ?? null,
            'courier_name'         => $courierData['courier_name'] ?? $this->driver,
        ];

        if ($newOrderNumber) {
            $orderUpdates['order_number'] = $newOrderNumber;
        }

        $order->update($orderUpdates);

        // For Fardar, the waybill_no IS the scannable barcode. The 'barcode' field
        // returned by Fardar is a placeholder (e.g. "API--------") and must not be used.
        $barcodeForPdf = ($this->driver === 'fardar')
            ? $waybillNumber
            : (string) ($courierData['barcode'] ?? $waybillNumber);

        // Generate PDF waybill using fresh courier response values before waybill relation exists.
        $pdfPath = $this->generateWaybillPdf(
            $order,
            $waybillNumber,
            $barcodeForPdf,
            is_array($courierData['raw_response'] ?? null) ? $courierData['raw_response'] : []
        );

        return Waybill::updateOrCreate(
            ['order_id' => $order->id],
            [
                'waybill_number'   => $waybillNumber,
                'pdf_path'         => $pdfPath,
                'barcode'          => $barcodeForPdf,
                'courier_response' => $courierData,
                'generated_at'     => now(),
            ]
        );
    }

    /**
     * Generate PDF waybill using DomPDF.
     */
    public function generateWaybillPdf(Order $order, string $waybillNumber, string $barcodeValue = '', array $fardarRaw = []): string
    {
        $waybillPaper = [0, 0, 283.46, 425.20]; // 100mm x 150mm

        $pdf = Pdf::loadView('pdf.waybill', [
            'order'          => $order,
            'waybill_number' => $waybillNumber,
            'barcode_value'  => $barcodeValue,
            'fardar_raw'     => $fardarRaw,
            'seller'         => $order->seller,
            'generated_at'   => now()->format('d M Y H:i'),
        ])->setPaper($waybillPaper, 'portrait');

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

        // Log the actual Fardar response keys to aid debugging.
        // Fardar commonly omits `barcode`; `waybill_no` is the canonical value.
        $resolvedOrderId = $this->resolveFardarOrderId($body, $order->order_number);

        Log::info('Fardar API response keys [diag]', [
            'request_order_id'   => $order->order_number,
            'response_order_id'  => $body['order_id'] ?? 'MISSING',
            'response_order_no'  => $body['order_no'] ?? 'MISSING',
            'response_order_num' => $body['order_number'] ?? 'MISSING',
            'resolved_order_id'  => $resolvedOrderId ?? 'MISSING',
            'status'             => $body['status'] ?? null,
            'waybill_no'         => $body['waybill_no'] ?? 'MISSING',
            'waybill_id'         => $body['waybill_id'] ?? 'MISSING',
            'barcode'            => $body['barcode'] ?? 'MISSING',
        ]);

        $responseStatus = (int) ($body['status'] ?? 0);
        if (!in_array($responseStatus, [200, 201], true)) {
            $msg = $body['message'] ?? $body['error'] ?? 'unknown';
            throw new \RuntimeException('Fardar request failed with status ' . ($body['status'] ?? 'unknown') . ': ' . $msg);
        }

        $resolvedWaybill = $this->resolveFardarWaybillNumber($body, $payload);
        if (!$resolvedWaybill) {
            throw new \RuntimeException('Fardar response missing waybill value. Keys returned: ' . implode(', ', array_keys($body)));
        }

        return [
            'waybill_id' => $resolvedWaybill,
            'tracking_url' => $body['tracking_url'] ?? $body['track_url'] ?? $body['url'] ?? null,
            'order_id' => $resolvedOrderId,
            // In Fardar flow, print the waybill itself as barcode text/value.
            'barcode' => $resolvedWaybill,
            'courier_name' => $account->courier_name,
            'status' => 'created',
            'raw_response' => $body,
        ];
    }

    private function resolveFardarWaybillNumber(array $response, array $payload): ?string
    {
        $candidates = [
            $response['waybill_no'] ?? null,
            $response['waybill_number'] ?? null,
            $response['waybillNo'] ?? null,
            $response['awb'] ?? null,
            $response['tracking_no'] ?? null,
            $response['tracking_number'] ?? null,
            $response['barcode_number'] ?? null,
            $response['barcode_no'] ?? null,
            $response['barcode'] ?? null,
            $response['waybill_id'] ?? null,
            $payload['waybill_id'] ?? null,
        ];

        foreach ($candidates as $candidate) {
            if (!is_string($candidate)) {
                continue;
            }

            $value = trim($candidate);
            if ($value === '' || !$this->isUsableFardarBarcode($value)) {
                continue;
            }

            // Prefer values that contain at least one digit (typical waybill shape like API3602834).
            if (preg_match('/\d/', $value)) {
                return $value;
            }
        }

        foreach ($candidates as $candidate) {
            if (!is_string($candidate)) {
                continue;
            }

            $value = trim($candidate);
            if ($value !== '' && $this->isUsableFardarBarcode($value)) {
                return $value;
            }
        }

        return null;
    }

    private function extractFardarBarcode(array $response): ?string
    {
        $candidates = [
            // Prefer waybill values returned by Fardar (these are typically scannable IDs).
            $response['waybill_no'] ?? null,
            $response['waybill_id'] ?? null,
            $response['barcode'] ?? null,
            $response['barcode_number'] ?? null,
            $response['barcode_no'] ?? null,
        ];

        foreach ($candidates as $candidate) {
            if (!is_string($candidate)) {
                continue;
            }

            $value = trim($candidate);
            if ($value === '') {
                continue;
            }

            if ($this->isUsableFardarBarcode($value)) {
                return $value;
            }
        }

        return null;
    }

    private function isUsableFardarBarcode(string $value): bool
    {
        // Reject known placeholder patterns like API--------.
        if (preg_match('/^api-+$/i', $value)) {
            return false;
        }

        // Require at least 4 non-separator chars to avoid placeholder-only values.
        $core = preg_replace('/[-_\s]+/', '', $value);
        return is_string($core) && strlen($core) >= 4;
    }

    private function resolveCourierOrderNumber(Order $order, array $courierData): ?string
    {
        if (!array_key_exists('order_id', $courierData)) {
            return null;
        }

        $raw = $courierData['order_id'];
        if (is_array($raw) || is_object($raw) || $raw === null) {
            return null;
        }

        $candidate = trim((string) $raw);
        if ($candidate === '' || strlen($candidate) > 50) {
            return null;
        }

        $exists = Order::where('order_number', $candidate)
            ->where('id', '!=', $order->id)
            ->exists();

        if ($exists) {
            return null;
        }

        return $candidate;
    }

    private function resolveFardarOrderId(array $response, ?string $localOrderNumber = null): ?string
    {
        $nestedSources = [
            is_array($response['data'] ?? null) ? $response['data'] : [],
            is_array($response['result'] ?? null) ? $response['result'] : [],
            is_array($response['response'] ?? null) ? $response['response'] : [],
            is_array($response['payload'] ?? null) ? $response['payload'] : [],
        ];

        $candidates = [
            $response['order_id'] ?? null,
            $response['order_no'] ?? null,
            $response['order_number'] ?? null,
            $response['fde_order_no'] ?? null,
            $response['fardar_order_id'] ?? null,
            $response['fardar_order_no'] ?? null,
            $response['fde_order_id'] ?? null,
            $response['external_order_id'] ?? null,
            $response['external_order_no'] ?? null,
            $response['parcel_id'] ?? null,
            $response['shipment_id'] ?? null,
            $response['consignment_id'] ?? null,
            $response['consignment_no'] ?? null,
            $response['reference_no'] ?? null,
        ];

        foreach ($nestedSources as $nested) {
            $candidates[] = $nested['order_id'] ?? null;
            $candidates[] = $nested['order_no'] ?? null;
            $candidates[] = $nested['order_number'] ?? null;
            $candidates[] = $nested['fde_order_no'] ?? null;
            $candidates[] = $nested['fardar_order_id'] ?? null;
            $candidates[] = $nested['fardar_order_no'] ?? null;
            $candidates[] = $nested['fde_order_id'] ?? null;
            $candidates[] = $nested['external_order_id'] ?? null;
            $candidates[] = $nested['external_order_no'] ?? null;
            $candidates[] = $nested['parcel_id'] ?? null;
            $candidates[] = $nested['shipment_id'] ?? null;
            $candidates[] = $nested['consignment_id'] ?? null;
            $candidates[] = $nested['consignment_no'] ?? null;
            $candidates[] = $nested['reference_no'] ?? null;
        }

        foreach ($candidates as $candidate) {
            if (is_array($candidate) || is_object($candidate) || $candidate === null) {
                continue;
            }

            $value = trim((string) $candidate);
            if ($value === '' || strlen($value) > 50) {
                continue;
            }

            if ($localOrderNumber !== null && $value === trim($localOrderNumber)) {
                continue;
            }

            return $value;
        }

        return null;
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
