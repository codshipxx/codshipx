<?php

namespace App\Services;

use App\Models\CodPaymentEntry;
use App\Models\Order;
use App\Models\SellerCourierAccount;
use App\Models\User;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class FardarFinanceSyncService
{
    public function syncForSeller(User $seller, bool $replaceExisting = false): array
    {
        /** @var SellerCourierAccount|null $account */
        $account = $this->resolveSellerAccount($seller);

        if (!$account || !$account->is_active) {
            return [
                'ok' => false,
                'message' => 'Active courier account not found for this seller.',
                'processed' => 0,
                'created' => 0,
                'updated' => 0,
                'skipped' => 0,
            ];
        }

        $endpoint = trim((string) ($account->reverse_api_url ?: ''));
        if ($endpoint === '') {
            return [
                'ok' => false,
                'message' => 'Reverse API URL is not configured for this seller courier account.',
                'processed' => 0,
                'created' => 0,
                'updated' => 0,
                'skipped' => 0,
            ];
        }

        $payload = [
            'client_id' => trim((string) $account->client_id),
            'api_key' => trim((string) $account->api_key),
            'api_secret' => trim((string) ($account->api_secret ?? '')),
            'secret' => trim((string) ($account->api_secret ?? '')),
        ];

        $payload = array_filter($payload, fn($value) => $value !== '');

        $responseMeta = $this->fetchFinanceBody($endpoint, $payload);
        $body = $responseMeta['body'];

        if (!is_array($body)) {
            Log::warning('Fardar finance sync invalid response body', [
                'seller_id' => $seller->id,
                'endpoint' => $endpoint,
                'message' => $responseMeta['message'] ?? 'Unparseable response',
                'status_code' => $responseMeta['status_code'] ?? null,
            ]);

            return [
                'ok' => false,
                'message' => $responseMeta['message'] ?? 'Invalid response from reverse API endpoint.',
                'processed' => 0,
                'created' => 0,
                'updated' => 0,
                'skipped' => 0,
            ];
        }

        $rowsByStatus = $this->extractRowsByStatus($body);

        if ($replaceExisting) {
            $statuses = array_keys(array_filter($rowsByStatus, fn(array $rows) => count($rows) > 0));
            if (!empty($statuses)) {
                CodPaymentEntry::where('seller_id', $seller->id)->whereIn('status', $statuses)->delete();
            }
        }

        $stats = ['processed' => 0, 'created' => 0, 'updated' => 0, 'skipped' => 0];

        foreach ($rowsByStatus as $status => $rows) {
            foreach ($rows as $row) {
                $stats['processed']++;

                $normalized = $this->normalizeFinanceRow($row, $status, $account->courier_name);

                if (!$normalized['waybill_number'] && !$normalized['order_number']) {
                    $stats['skipped']++;
                    continue;
                }

                $orderId = null;
                if ($normalized['waybill_number']) {
                    $orderId = Order::where('seller_id', $seller->id)
                        ->where(function ($q) use ($normalized) {
                            $q->where('waybill_number', $normalized['waybill_number'])
                                ->orWhere('courier_waybill_id', $normalized['waybill_number']);
                        })
                        ->value('id');
                }

                $identity = [
                    'seller_id' => $seller->id,
                    'status' => $normalized['status'],
                ];

                if ($normalized['waybill_number']) {
                    $identity['waybill_number'] = $normalized['waybill_number'];
                } elseif ($normalized['order_number']) {
                    $identity['order_number'] = $normalized['order_number'];
                }

                if ($normalized['payment_date']) {
                    $identity['payment_date'] = $normalized['payment_date'];
                }

                $model = CodPaymentEntry::where($identity)->first();

                $values = [
                    'order_id' => $orderId,
                    'status' => $normalized['status'],
                    'payment_date' => $normalized['payment_date'],
                    'courier_name' => $normalized['courier_name'],
                    'waybill_number' => $normalized['waybill_number'],
                    'order_number' => $normalized['order_number'],
                    'customer_name' => $normalized['customer_name'],
                    'parcel_amount' => $normalized['parcel_amount'],
                    'delivery_fee' => $normalized['delivery_fee'],
                    'return_fee' => $normalized['return_fee'],
                    'cod_commission_fee_percent' => $normalized['cod_commission_fee_percent'],
                    'previous_credit_balance' => $normalized['previous_credit_balance'],
                    'cod_commission_amount' => $normalized['cod_commission_amount'],
                    'sub_pay_amount' => $normalized['sub_pay_amount'],
                    'pay_amount' => $normalized['pay_amount'],
                    'source_type' => 'fardar_api',
                    'source_file' => null,
                    'meta' => [
                        'synced_at' => now()->toDateTimeString(),
                        'raw_row' => $row,
                    ],
                ];

                if ($model) {
                    $model->update($values);
                    $stats['updated']++;
                } else {
                    CodPaymentEntry::create(array_merge($identity, $values));
                    $stats['created']++;
                }
            }
        }

        return [
            'ok' => true,
            'message' => 'Fardar finance sync completed.',
            'processed' => $stats['processed'],
            'created' => $stats['created'],
            'updated' => $stats['updated'],
            'skipped' => $stats['skipped'],
            'status_counts' => [
                'ongoing' => count($rowsByStatus['ongoing']),
                'pending' => count($rowsByStatus['pending']),
                'received' => count($rowsByStatus['received']),
            ],
        ];
    }

    public function syncAllActiveSellers(bool $replaceExisting = false): array
    {
        $accounts = SellerCourierAccount::query()
            ->where('is_active', true)
            ->whereNotNull('reverse_api_url')
            ->where(function ($q) {
                $q->whereRaw('LOWER(courier_name) = ?', ['fardar'])
                    ->orWhereRaw('LOWER(courier_name) LIKE ?', ['%fardar%']);
            })
            ->with('user')
            ->get();

        $totals = [
            'sellers' => 0,
            'processed' => 0,
            'created' => 0,
            'updated' => 0,
            'skipped' => 0,
            'errors' => 0,
        ];
        $results = [];

        foreach ($accounts as $account) {
            if (!$account->user) {
                continue;
            }

            $totals['sellers']++;
            try {
                $result = $this->syncForSeller($account->user, $replaceExisting);
                $results[] = array_merge(['seller_id' => $account->user_id], $result);
                $totals['processed'] += (int) ($result['processed'] ?? 0);
                $totals['created'] += (int) ($result['created'] ?? 0);
                $totals['updated'] += (int) ($result['updated'] ?? 0);
                $totals['skipped'] += (int) ($result['skipped'] ?? 0);

                if (!($result['ok'] ?? false)) {
                    $totals['errors']++;
                    Log::warning('Fardar finance sync returned non-ok result', [
                        'seller_id' => $account->user_id,
                        'message' => $result['message'] ?? 'Unknown error',
                    ]);
                }
            } catch (\Throwable $e) {
                $totals['errors']++;
                Log::warning('Fardar finance sync failed for seller', [
                    'seller_id' => $account->user_id,
                    'message' => $e->getMessage(),
                ]);
            }
        }

        return ['totals' => $totals, 'results' => $results];
    }

    private function resolveSellerAccount(User $seller): ?SellerCourierAccount
    {
        $account = SellerCourierAccount::query()
            ->where('user_id', $seller->id)
            ->where('is_active', true)
            ->where(function ($q) {
                $q->whereRaw('LOWER(courier_name) = ?', ['fardar'])
                    ->orWhereRaw('LOWER(courier_name) LIKE ?', ['%fardar%']);
            })
            ->orderByDesc('approved_at')
            ->orderByDesc('id')
            ->first();

        if ($account) {
            return $account;
        }

        return $seller->courierAccount;
    }

    private function fetchFinanceBody(string $endpoint, array $payload): array
    {
        $attempts = [
            fn() => Http::timeout(25)->asForm()->post($endpoint, $payload),
            fn() => Http::timeout(25)->asJson()->post($endpoint, $payload),
            fn() => Http::timeout(25)->get($endpoint, $payload),
        ];

        $lastMessage = 'Invalid response from reverse API endpoint.';
        $lastStatus = null;

        foreach ($attempts as $attempt) {
            try {
                $response = $attempt();
                $lastStatus = $response->status();

                $decoded = $response->json();
                if (is_array($decoded)) {
                    $configError = $this->detectEndpointMisconfiguration($decoded);
                    if ($configError) {
                        return [
                            'body' => null,
                            'message' => $configError,
                            'status_code' => $lastStatus,
                        ];
                    }

                    return [
                        'body' => $decoded,
                        'message' => null,
                        'status_code' => $lastStatus,
                    ];
                }

                $text = trim((string) $response->body());
                if ($text !== '') {
                    $csvRows = $this->parseCsvRows($text);
                    if (!empty($csvRows)) {
                        return [
                            'body' => ['pending' => $csvRows],
                            'message' => null,
                            'status_code' => $lastStatus,
                        ];
                    }

                    if (stripos($text, 'waybill_number and status are required') !== false) {
                        return [
                            'body' => null,
                            'message' => 'Reverse API URL appears to be set to the webhook endpoint. Set reverse_api_url to Fardar finance API URL.',
                            'status_code' => $lastStatus,
                        ];
                    }
                }

                $lastMessage = $response->successful()
                    ? 'Invalid response from reverse API endpoint.'
                    : ('Reverse API request failed with HTTP ' . $response->status() . '.');
            } catch (\Throwable $e) {
                $lastMessage = $e->getMessage();
            }
        }

        return [
            'body' => null,
            'message' => $lastMessage,
            'status_code' => $lastStatus,
        ];
    }

    private function detectEndpointMisconfiguration(array $body): ?string
    {
        $error = strtolower(trim((string) ($body['error'] ?? $body['message'] ?? '')));
        if (
            str_contains($error, 'waybill_number and status are required') ||
            str_contains($error, 'waybill_number') && str_contains($error, 'required')
        ) {
            return 'Reverse API URL appears to be set to the webhook endpoint. Set reverse_api_url to Fardar finance API URL.';
        }

        return null;
    }

    private function parseCsvRows(string $text): array
    {
        $lines = preg_split('/\r\n|\n|\r/', $text);
        $lines = array_values(array_filter(array_map('trim', $lines), fn($line) => $line !== ''));

        if (count($lines) < 2) {
            return [];
        }

        $header = str_getcsv($lines[0]);
        if (!$header || count($header) < 2) {
            return [];
        }

        $keys = array_map(function ($value) {
            return strtolower(trim((string) preg_replace('/[^a-z0-9]+/i', '_', (string) $value), '_'));
        }, $header);

        $rows = [];
        for ($i = 1; $i < count($lines); $i++) {
            $values = str_getcsv($lines[$i]);
            if (!$values) {
                continue;
            }

            $row = [];
            foreach ($keys as $index => $key) {
                if ($key === '') {
                    continue;
                }
                $row[$key] = trim((string) ($values[$index] ?? ''));
            }

            if ($row !== []) {
                $rows[] = $row;
            }
        }

        return $rows;
    }

    private function extractRowsByStatus(array $body): array
    {
        $rowsByStatus = [
            'ongoing' => [],
            'pending' => [],
            'received' => [],
        ];

        foreach ($body as $key => $value) {
            if (!is_array($value)) {
                continue;
            }

            $statusFromKey = $this->mapStatus((string) $key);
            $rows = $this->extractObjectRows($value);
            if (!$rows) {
                continue;
            }

            if ($statusFromKey) {
                $rowsByStatus[$statusFromKey] = array_merge($rowsByStatus[$statusFromKey], $rows);
            } else {
                foreach ($rows as $row) {
                    $rowStatus = $this->mapStatus((string) ($row['status'] ?? $row['payment_status'] ?? $row['invoice_status'] ?? '')) ?: 'pending';
                    $rowsByStatus[$rowStatus][] = $row;
                }
            }
        }

        if (!array_filter($rowsByStatus, fn(array $rows) => count($rows) > 0)) {
            $rows = $this->extractObjectRows($body);
            foreach ($rows as $row) {
                $rowStatus = $this->mapStatus((string) ($row['status'] ?? $row['payment_status'] ?? $row['invoice_status'] ?? '')) ?: 'pending';
                $rowsByStatus[$rowStatus][] = $row;
            }
        }

        return $rowsByStatus;
    }

    private function extractObjectRows(array $value): array
    {
        if ($this->isListOfAssociativeArrays($value)) {
            return $value;
        }

        $candidateKeys = ['data', 'rows', 'items', 'list', 'results', 'invoices', 'records'];
        foreach ($candidateKeys as $key) {
            if (!isset($value[$key]) || !is_array($value[$key])) {
                continue;
            }
            if ($this->isListOfAssociativeArrays($value[$key])) {
                return $value[$key];
            }
        }

        return [];
    }

    private function isListOfAssociativeArrays(array $value): bool
    {
        if ($value === [] || array_keys($value) !== range(0, count($value) - 1)) {
            return false;
        }

        foreach ($value as $row) {
            if (!is_array($row) || $row === []) {
                return false;
            }
            $firstKey = array_key_first($row);
            if (!is_string($firstKey)) {
                return false;
            }
        }

        return true;
    }

    private function normalizeFinanceRow(array $row, string $fallbackStatus, ?string $courierName): array
    {
        $parcelAmount = $this->pickAmount($row, ['parcel_amount', 'parcel amount', 'amount', 'total_parcel_amount', 'cod_amount', 'cod amount']);
        $deliveryFee = $this->pickAmount($row, ['delivery_fee', 'delivery fee', 'total_delivery_fee', 'delivery_charge', 'delivery charge']);
        $returnFee = $this->pickAmount($row, ['return_fee', 'return fee', 'total_return_fee', 'return_charge', 'return charge']);
        $commissionPercent = $this->pickAmount($row, ['cod_commission_fee_percent', 'cod_commission_percent', 'cod commission %', 'commission_percent']);
        $commissionAmount = $this->pickAmount($row, ['cod_commission_amount', 'cod commission amount', 'cod_commission', 'cod commission', 'commission_amount']);
        $previousCredit = $this->pickAmount($row, ['previous_credit_balance', 'previous credit balance', 'credit_balance', 'previous_balance']);

        if ($commissionAmount <= 0 && $commissionPercent > 0) {
            $commissionAmount = (($parcelAmount - $deliveryFee) * $commissionPercent) / 100;
        }

        $subPayAmount = $parcelAmount - ($deliveryFee + $returnFee + $commissionAmount);
        $payAmount = $subPayAmount - $previousCredit;

        $status = $this->mapStatus(
            (string) ($this->pickString($row, ['status', 'payment_status', 'invoice_status', 'payment_state', 'state', 'category']) ?? '')
        ) ?: $fallbackStatus;

        return [
            'status' => $status,
            'payment_date' => $this->normalizeDate($this->pickString($row, ['payment_date', 'delivered_date', 'delivered_at', 'paid_date', 'invoice_date', 'last_scan_date', 'last scan date', 'order_date', 'order date', 'date'])),
            'courier_name' => $this->pickString($row, ['courier_name', 'deliver_name', 'delivered_by', 'courier']) ?: $courierName,
            'waybill_number' => $this->pickString($row, ['waybill_number', 'waybill', 'waybill_id', 'awb', 'tracking_number']),
            'order_number' => $this->pickString($row, ['order_number', 'order_no', 'order_id', 'order id', 'invoice_number', 'invoice_no', 'id']),
            'customer_name' => $this->pickString($row, ['customer_name', 'customer', 'client_name', 'client']),
            'parcel_amount' => round($parcelAmount, 2),
            'delivery_fee' => round($deliveryFee, 2),
            'return_fee' => round($returnFee, 2),
            'cod_commission_fee_percent' => round($commissionPercent, 3),
            'previous_credit_balance' => round($previousCredit, 2),
            'cod_commission_amount' => round($commissionAmount, 2),
            'sub_pay_amount' => round($subPayAmount, 2),
            'pay_amount' => round($payAmount, 2),
        ];
    }

    private function normalizeDate(?string $value): ?string
    {
        if (!$value) {
            return null;
        }

        try {
            return Carbon::parse($value)->toDateString();
        } catch (\Throwable $e) {
            return null;
        }
    }

    private function mapStatus(string $raw): ?string
    {
        $normalized = strtolower(trim((string) preg_replace('/[^a-z0-9]+/i', '_', $raw), '_'));
        if ($normalized === '') {
            return null;
        }

        if (str_contains($normalized, 'ongoing') || str_contains($normalized, 'on_going')) {
            return 'ongoing';
        }
        if (str_contains($normalized, 'pending')) {
            return 'pending';
        }
        if (
            str_contains($normalized, 'complete') ||
            str_contains($normalized, 'completed') ||
            str_contains($normalized, 'received') ||
            str_contains($normalized, 'paid')
        ) {
            return 'received';
        }

        return null;
    }

    private function pickString(array $row, array $keys): ?string
    {
        foreach ($keys as $key) {
            if (!array_key_exists($key, $row) || trim((string) $row[$key]) === '') {
                continue;
            }
            return trim((string) $row[$key]);
        }

        foreach ($row as $key => $value) {
            $normalized = strtolower(trim((string) preg_replace('/[^a-z0-9]+/i', '_', (string) $key), '_'));
            foreach ($keys as $candidate) {
                $candidateNorm = strtolower(trim((string) preg_replace('/[^a-z0-9]+/i', '_', (string) $candidate), '_'));
                if ($normalized === $candidateNorm && trim((string) $value) !== '') {
                    return trim((string) $value);
                }
            }
        }

        return null;
    }

    private function pickAmount(array $row, array $keys): float
    {
        $value = $this->pickString($row, $keys);
        if ($value === null) {
            return 0.0;
        }

        $normalized = preg_replace('/[^0-9\.-]/', '', $value);
        if ($normalized === '' || $normalized === '-' || $normalized === '.') {
            return 0.0;
        }

        return (float) $normalized;
    }
}
