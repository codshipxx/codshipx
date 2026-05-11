<?php

namespace App\Services;

use App\Models\Order;
use App\Models\SellerCourierAccount;
use App\Models\Waybill;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class FardarWebhookRecoveryService
{
    public function recoverOrderByWaybill(string $waybillNumber, string $source = 'webhook_fardar_lookup'): ?Order
    {
        Log::info('Courier webhook recovery: Starting recovery attempt', [
            'waybill_number' => $waybillNumber,
            'source' => $source,
        ]);

        $directOrder = $this->findOrderByWaybillDirect($waybillNumber);
        if ($directOrder) {
            Log::info('Courier webhook recovery: Direct DB match SUCCESS', [
                'waybill_number' => $waybillNumber,
                'order_id' => $directOrder->id,
                'order_number' => $directOrder->order_number,
                'seller_id' => $directOrder->seller_id,
                'source' => $source,
            ]);

            $directOrder->update([
                'waybill_number' => $directOrder->waybill_number ?: $waybillNumber,
                'courier_waybill_id' => $directOrder->courier_waybill_id ?: $waybillNumber,
                'courier_name' => $directOrder->courier_name ?: 'Fardar',
            ]);

            Waybill::updateOrCreate(
                ['order_id' => $directOrder->id],
                [
                    'waybill_number' => $waybillNumber,
                    'barcode' => $waybillNumber,
                    'courier_response' => [
                        'waybill_id' => $waybillNumber,
                        'courier_name' => 'Fardar',
                        'source' => $source,
                        'matched_by' => 'direct_db_waybill',
                    ],
                    'generated_at' => now(),
                ]
            );

            return $directOrder->fresh();
        }

        $accounts = SellerCourierAccount::query()
            ->where('is_active', true)
            ->where(function ($q) {
                $q->whereRaw('LOWER(courier_name) = ?', ['fardar'])
                    ->orWhereRaw('LOWER(courier_name) LIKE ?', ['%fardar%']);
            })
            ->get();

        Log::info('Courier webhook recovery: Found Fardar accounts', [
            'waybill_number' => $waybillNumber,
            'account_count' => $accounts->count(),
            'account_sellers' => $accounts->pluck('user_id')->toArray(),
        ]);

        $lastResponseBody = [];
        $lastReferences = [];

        foreach ($accounts as $account) {
            try {
                Log::debug('Courier webhook recovery: Trying account', [
                    'waybill_number' => $waybillNumber,
                    'seller_id' => $account->user_id,
                    'client_id' => $account->client_id,
                ]);

                $body = $this->fetchFardarBody('https://www.fdedomestic.com/api/parcel/existing_waybill_api_v1.php', $account, $waybillNumber);
                if (!is_array($body) || empty($body)) {
                    Log::debug('Courier webhook recovery: Primary API returned empty/invalid response', [
                        'waybill_number' => $waybillNumber,
                        'seller_id' => $account->user_id,
                        'response_type' => gettype($body),
                        'response_keys' => is_array($body) ? array_keys($body) : null,
                    ]);
                    continue;
                }

                $lastResponseBody = $body;
                $lastReferences = $this->extractFardarOrderReferences($body);

                Log::debug('Courier webhook recovery: Primary API response', [
                    'waybill_number' => $waybillNumber,
                    'seller_id' => $account->user_id,
                    'response_keys' => array_keys($body),
                    'extracted_refs' => $lastReferences,
                ]);

                $order = $this->matchOrderForAccount((int) $account->user_id, $lastReferences, $body);

                if (!$order) {
                    Log::debug('Courier webhook recovery: No match with primary API, trying fallback', [
                        'waybill_number' => $waybillNumber,
                        'seller_id' => $account->user_id,
                    ]);

                    $fallbackBody = $this->fetchFardarBody('https://www.fdedomestic.com/api/parcel/track_api_v1.php', $account, $waybillNumber);
                    if (is_array($fallbackBody) && !empty($fallbackBody)) {
                        $body = array_merge($body, ['fallback_source' => 'track_api_v1', 'fallback_response' => $fallbackBody]);
                        $lastResponseBody = $body;
                        $lastReferences = $this->extractFardarOrderReferences($fallbackBody);

                        Log::debug('Courier webhook recovery: Fallback API response', [
                            'waybill_number' => $waybillNumber,
                            'seller_id' => $account->user_id,
                            'fallback_keys' => array_keys($fallbackBody),
                            'fallback_refs' => $lastReferences,
                        ]);

                        $order = $this->matchOrderForAccount((int) $account->user_id, $lastReferences, $fallbackBody);
                    } else {
                        Log::debug('Courier webhook recovery: Fallback API also failed', [
                            'waybill_number' => $waybillNumber,
                            'seller_id' => $account->user_id,
                            'fallback_response_type' => gettype($fallbackBody),
                        ]);
                    }
                }

                if (!$order) {
                    Log::debug('Courier webhook recovery: No order match for this account', [
                        'waybill_number' => $waybillNumber,
                        'seller_id' => $account->user_id,
                    ]);
                    continue;
                }

                Log::info('Courier webhook recovery: SUCCESS - Order found and updated', [
                    'waybill_number' => $waybillNumber,
                    'order_id' => $order->id,
                    'order_number' => $order->order_number,
                    'seller_id' => $order->seller_id,
                    'source' => $source,
                ]);

                $order->update([
                    'waybill_number' => $order->waybill_number ?: $waybillNumber,
                    'courier_waybill_id' => $order->courier_waybill_id ?: $waybillNumber,
                    'courier_name' => $order->courier_name ?: ($account->courier_name ?: 'Fardar'),
                ]);

                Waybill::updateOrCreate(
                    ['order_id' => $order->id],
                    [
                        'waybill_number' => $waybillNumber,
                        'barcode' => $waybillNumber,
                        'courier_response' => [
                            'waybill_id' => $waybillNumber,
                            'courier_name' => $account->courier_name ?: 'Fardar',
                            'raw_response' => $body,
                            'source' => $source,
                        ],
                        'generated_at' => now(),
                    ]
                );

                Log::info('Courier webhook: recovered missing order via Fardar lookup', [
                    'waybill_number' => $waybillNumber,
                    'order_id' => $order->id,
                    'seller_id' => $order->seller_id,
                    'source' => $source,
                ]);

                return $order->fresh();
            } catch (\Throwable $e) {
                Log::warning('Courier webhook: Fardar lookup failed for unmatched waybill', [
                    'waybill_number' => $waybillNumber,
                    'seller_id' => $account->user_id,
                    'message' => $e->getMessage(),
                    'source' => $source,
                ]);
            }
        }

        Log::info('Courier webhook recovery: No matches found for any account, trying global matching', [
            'waybill_number' => $waybillNumber,
            'last_response_keys' => !empty($lastResponseBody) ? array_keys($lastResponseBody) : null,
            'last_references' => $lastReferences,
        ]);

        if (!empty($lastReferences)) {
            $order = $this->matchOrderByReferencesGlobal($lastReferences);
            if ($order) {
                $this->logGlobalRecovery($waybillNumber, $order, $source, $lastResponseBody);
                return $order->fresh();
            } else {
                Log::info('Courier webhook recovery: Global reference matching failed', [
                    'waybill_number' => $waybillNumber,
                    'references' => $lastReferences,
                ]);
            }
        }

        if (!empty($lastResponseBody)) {
            $order = $this->matchOrderByRecipientContextGlobal($lastResponseBody);
            if ($order) {
                $this->logGlobalRecovery($waybillNumber, $order, $source, $lastResponseBody);
                return $order->fresh();
            } else {
                Log::info('Courier webhook recovery: Global recipient context matching failed', [
                    'waybill_number' => $waybillNumber,
                    'response_keys' => array_keys($lastResponseBody),
                ]);
            }
        }

        $hasRecoveryContext = $this->hasRecoveryContext($lastReferences, $lastResponseBody);
        $warningCacheKey = 'fardar_recovery_unknown_waybill_warned:' . $waybillNumber;

        if (!$hasRecoveryContext) {
            Log::info('Courier webhook recovery: Unknown waybill with no recovery context', [
                'waybill_number' => $waybillNumber,
                'source' => $source,
                'accounts_tried' => $accounts->count(),
                'first_seen_in_window' => Cache::add($warningCacheKey, true, now()->addMinutes(30)),
            ]);
        } else {
            Log::warning('Courier webhook recovery: COMPLETE FAILURE - No recovery method worked', [
                'waybill_number' => $waybillNumber,
                'source' => $source,
                'accounts_tried' => $accounts->count(),
                'has_recovery_context' => $hasRecoveryContext,
            ]);
        }

        return null;
    }

    private function fetchFardarBody(string $endpoint, SellerCourierAccount $account, string $waybillNumber): array
    {
        try {
            $response = Http::asForm()
                ->timeout(15)
                ->post($endpoint, [
                    'client_id' => trim((string) $account->client_id),
                    'api_key' => trim((string) $account->api_key),
                    'waybill_id' => trim($waybillNumber),
                ]);

            $body = $response->json();
            if (!is_array($body)) {
                Log::debug('Fardar response not array', [
                    'endpoint' => $endpoint,
                    'seller_id' => $account->user_id,
                    'waybill' => $waybillNumber,
                    'response_type' => gettype($body),
                ]);
                return [];
            }

            Log::debug('Fardar response received', [
                'endpoint' => $endpoint,
                'seller_id' => $account->user_id,
                'waybill' => $waybillNumber,
                'keys' => array_keys($body),
            ]);

            return $body;
        } catch (\Throwable $e) {
            Log::warning('Fardar API error', [
                'endpoint' => $endpoint,
                'seller_id' => $account->user_id,
                'waybill' => $waybillNumber,
                'error' => $e->getMessage(),
            ]);
            return [];
        }
    }

    private function matchOrderForAccount(int $sellerId, array $references, array $response): ?Order
    {
        $order = $this->matchOrderByReferences($sellerId, $references);
        if ($order) {
            return $order;
        }

        return $this->matchOrderByRecipientContext($sellerId, $response);
    }

    private function matchOrderByReferences(int $sellerId, array $references): ?Order
    {
        if (empty($references)) {
            Log::debug('Courier webhook recovery: No references to match', [
                'seller_id' => $sellerId,
                'references' => $references,
            ]);
            return null;
        }

        Log::debug('Courier webhook recovery: Attempting reference matching', [
            'seller_id' => $sellerId,
            'references' => $references,
        ]);

        $order = Order::query()
            ->where('seller_id', $sellerId)
            ->where(function ($q) use ($references) {
                $stringRefs = array_values(array_filter($references, fn ($value) => !ctype_digit((string) $value)));
                $numericRefs = array_values(array_unique(array_map('intval', array_filter($references, fn ($value) => ctype_digit((string) $value)))));

                if (!empty($stringRefs)) {
                    $q->whereIn('order_number', $stringRefs);
                }

                if (!empty($numericRefs)) {
                    $method = !empty($stringRefs) ? 'orWhereIn' : 'whereIn';
                    $q->{$method}('id', $numericRefs);
                }
            })
            ->orderByDesc('id')
            ->first();

        if ($order) {
            Log::debug('Courier webhook recovery: Reference match SUCCESS', [
                'seller_id' => $sellerId,
                'order_id' => $order->id,
                'order_number' => $order->order_number,
                'matched_refs' => $references,
            ]);
        } else {
            Log::debug('Courier webhook recovery: Reference match FAILED', [
                'seller_id' => $sellerId,
                'references' => $references,
                'string_refs' => array_values(array_filter($references, fn ($value) => !ctype_digit((string) $value))),
                'numeric_refs' => array_values(array_unique(array_map('intval', array_filter($references, fn ($value) => ctype_digit((string) $value))))),
            ]);
        }

        return $order;
    }

    private function matchOrderByReferencesGlobal(array $references): ?Order
    {
        if (empty($references)) {
            return null;
        }

        return Order::query()
            ->where(function ($q) use ($references) {
                $stringRefs = array_values(array_filter($references, fn ($value) => !ctype_digit((string) $value)));
                $numericRefs = array_values(array_unique(array_map('intval', array_filter($references, fn ($value) => ctype_digit((string) $value)))));

                if (!empty($stringRefs)) {
                    $q->whereIn('order_number', $stringRefs);
                }

                if (!empty($numericRefs)) {
                    $method = !empty($stringRefs) ? 'orWhereIn' : 'whereIn';
                    $q->{$method}('id', $numericRefs);
                }
            })
            ->orderByDesc('id')
            ->first();
    }

    private function matchOrderByRecipientContext(int $sellerId, array $response): ?Order
    {
        $context = $this->extractRecipientContext($response);
        $phones = $context['phones'];
        $orderDate = $context['order_date'];

        Log::debug('Courier webhook recovery: Attempting recipient context matching', [
            'seller_id' => $sellerId,
            'phones' => $phones,
            'order_date' => $orderDate,
            'name' => $context['name'],
            'city' => $context['city'],
        ]);

        if ($phones === [] || !$orderDate) {
            Log::debug('Courier webhook recovery: Insufficient context for matching', [
                'seller_id' => $sellerId,
                'phones_count' => count($phones),
                'has_date' => (bool) $orderDate,
            ]);
            return null;
        }

        $candidates = Order::query()
            ->where('seller_id', $sellerId)
            ->whereDate('created_at', $orderDate)
            ->where(function ($query) use ($phones) {
                foreach ($phones as $phone) {
                    $query->orWhere('customer_phone', $phone)
                        ->orWhere('customer_alt_phone', $phone)
                        ->orWhere('customer_phone_2', $phone);
                }
            })
            ->orderByDesc('id')
            ->get();

        Log::debug('Courier webhook recovery: Found phone/date candidates', [
            'seller_id' => $sellerId,
            'candidate_count' => $candidates->count(),
            'phones' => $phones,
            'order_date' => $orderDate,
        ]);

        if ($candidates->isEmpty()) {
            Log::debug('Courier webhook recovery: No phone/date matches found', [
                'seller_id' => $sellerId,
                'phones' => $phones,
                'order_date' => $orderDate,
            ]);
            return null;
        }

        if ($candidates->count() > 1 && $context['name'] !== '') {
            $normalizedName = $this->normalizeText($context['name']);
            $nameMatches = $candidates->filter(fn (Order $candidate) => $this->normalizeText((string) $candidate->customer_name) === $normalizedName)->values();

            Log::debug('Courier webhook recovery: Applied name filtering', [
                'seller_id' => $sellerId,
                'original_count' => $candidates->count(),
                'name_matches' => $nameMatches->count(),
                'context_name' => $context['name'],
                'normalized_name' => $normalizedName,
            ]);

            if ($nameMatches->count() === 1) {
                Log::debug('Courier webhook recovery: Name match SUCCESS', [
                    'seller_id' => $sellerId,
                    'order_id' => $nameMatches->first()->id,
                    'order_number' => $nameMatches->first()->order_number,
                ]);
                return $nameMatches->first();
            }
            if ($nameMatches->count() > 1) {
                $candidates = $nameMatches;
            }
        }

        if ($candidates->count() > 1 && $context['city'] !== '') {
            $normalizedCity = $this->normalizeText($context['city']);
            $cityMatches = $candidates->filter(fn (Order $candidate) => $this->normalizeText((string) $candidate->customer_city) === $normalizedCity)->values();

            Log::debug('Courier webhook recovery: Applied city filtering', [
                'seller_id' => $sellerId,
                'original_count' => $candidates->count(),
                'city_matches' => $cityMatches->count(),
                'context_city' => $context['city'],
                'normalized_city' => $normalizedCity,
            ]);

            if ($cityMatches->count() === 1) {
                Log::debug('Courier webhook recovery: City match SUCCESS', [
                    'seller_id' => $sellerId,
                    'order_id' => $cityMatches->first()->id,
                    'order_number' => $cityMatches->first()->order_number,
                ]);
                return $cityMatches->first();
            }
            if ($cityMatches->count() > 1) {
                $candidates = $cityMatches;
            }
        }

        if ($candidates->count() === 1) {
            Log::debug('Courier webhook recovery: Single candidate SUCCESS', [
                'seller_id' => $sellerId,
                'order_id' => $candidates->first()->id,
                'order_number' => $candidates->first()->order_number,
            ]);
            return $candidates->first();
        }

        Log::debug('Courier webhook recovery: Multiple candidates remain, cannot determine match', [
            'seller_id' => $sellerId,
            'candidate_count' => $candidates->count(),
            'candidate_ids' => $candidates->pluck('id')->toArray(),
            'candidate_order_numbers' => $candidates->pluck('order_number')->toArray(),
        ]);

        return null;
    }

    private function matchOrderByRecipientContextGlobal(array $response): ?Order
    {
        $context = $this->extractRecipientContext($response);
        $phones = $context['phones'];
        $orderDate = $context['order_date'];

        if ($phones === [] || !$orderDate) {
            return null;
        }

        return Order::query()
            ->whereDate('created_at', $orderDate)
            ->where(function ($query) use ($phones) {
                foreach ($phones as $phone) {
                    $query->orWhere('customer_phone', $phone)
                        ->orWhere('customer_alt_phone', $phone)
                        ->orWhere('customer_phone_2', $phone);
                }
            })
            ->orderByDesc('id')
            ->first();
    }

    private function logGlobalRecovery(string $waybillNumber, Order $order, string $source, array $body): void
    {
        $order->update([
            'waybill_number' => $order->waybill_number ?: $waybillNumber,
            'courier_waybill_id' => $order->courier_waybill_id ?: $waybillNumber,
            'courier_name' => $order->courier_name ?: 'Fardar',
        ]);

        Waybill::updateOrCreate(
            ['order_id' => $order->id],
            [
                'waybill_number' => $waybillNumber,
                'barcode' => $waybillNumber,
                'courier_response' => [
                    'waybill_id' => $waybillNumber,
                    'courier_name' => 'Fardar',
                    'raw_response' => $body,
                    'source' => $source,
                ],
                'generated_at' => now(),
            ]
        );

        Log::info('Courier webhook: recovered missing order via global Fardar lookup', [
            'waybill_number' => $waybillNumber,
            'order_id' => $order->id,
            'seller_id' => $order->seller_id,
            'source' => $source,
        ]);
    }

    public function extractFardarOrderReferences(array $response): array
    {
        $keys = [
            'order_id', 'order_no', 'order_number', 'reference_no', 'reference_number',
            'merchant_ref', 'merchant_reference', 'merchant_order_id', 'merchant_order_no',
            'merchant_order_number', 'order_ref', 'order_ref_no', 'order_ref_number',
            'reference', 'ref', 'parcel_id', 'awb', 'waybill_no', 'waybill_id',
            'tracking_number', 'trackingNumber', 'tracking_id', 'trackingId',
        ];

        return $this->extractScalarValuesByKeys($response, $keys);
    }

    private function extractRecipientContext(array $response): array
    {
        $dateKeys = ['order_date', 'created_date', 'created_at', 'date', 'pickup_date', 'shipment_date'];
        $phoneKeys = [
            'recipient_contact_number_1', 'recipient_contact_number_2', 'recipient_contact_1',
            'recipient_contact_2', 'customer_phone', 'customer_phone_1', 'customer_phone_2',
            'phone_1', 'phone_2', 'mobile', 'telephone', 'contact_number',
        ];
        $nameKeys = ['recipient_name', 'customer_name', 'consignee_name', 'name', 'receiver_name'];
        $cityKeys = ['recipient_city', 'city', 'city_name', 'destination_city', 'delivery_city'];

        $phones = [];
        foreach ($this->extractScalarValuesByKeys($response, $phoneKeys) as $phoneCandidate) {
            $normalized = $this->normalizePhone($phoneCandidate);
            if ($normalized === '') {
                continue;
            }

            foreach ($this->phoneVariants($normalized) as $variant) {
                $phones[$variant] = true;
            }
        }

        return [
            'order_date' => $this->normalizeDateCandidate($this->extractScalarValuesByKeys($response, $dateKeys)),
            'phones' => array_keys($phones),
            'name' => $this->firstNonEmptyString($this->extractScalarValuesByKeys($response, $nameKeys)),
            'city' => $this->firstNonEmptyString($this->extractScalarValuesByKeys($response, $cityKeys)),
        ];
    }

    private function extractScalarValuesByKeys(array $response, array $keys): array
    {
        $values = [];

        foreach ($response as $field => $value) {
            if (in_array($field, $keys, true) && !is_array($value) && !is_object($value) && $value !== null) {
                $trimmed = trim((string) $value);
                if ($trimmed !== '') {
                    $values[] = $trimmed;
                }
            }

            if (is_array($value)) {
                $values = array_merge($values, $this->extractScalarValuesByKeys($value, $keys));
            }
        }

        return array_values(array_unique($values));
    }

    private function normalizeDateCandidate(array $candidates): ?string
    {
        foreach ($candidates as $candidate) {
            $value = trim((string) $candidate);
            if ($value === '') {
                continue;
            }

            try {
                return Carbon::parse($value)->toDateString();
            } catch (\Throwable) {
            }
        }

        return null;
    }

    private function firstNonEmptyString(array $candidates): string
    {
        foreach ($candidates as $candidate) {
            $value = trim((string) $candidate);
            if ($value !== '') {
                return $value;
            }
        }

        return '';
    }

    private function normalizePhone(?string $value): string
    {
        $clean = preg_replace('/\D+/', '', (string) $value) ?: '';

        if (str_starts_with($clean, '0094') && strlen($clean) === 12) {
            return substr($clean, 2);
        }

        return $clean;
    }

    private function phoneVariants(string $phone): array
    {
        $variants = array_filter([$phone]);

        if (str_starts_with($phone, '94') && strlen($phone) === 11) {
            $variants[] = '0' . substr($phone, 2);
        }

        if (str_starts_with($phone, '0') && strlen($phone) === 10) {
            $variants[] = '94' . substr($phone, 1);
        }

        if (str_starts_with($phone, '0094') && strlen($phone) === 12) {
            $variants[] = '0' . substr($phone, 4);
            $variants[] = '94' . substr($phone, 4);
        }

        return array_values(array_unique($variants));
    }

    private function normalizeText(?string $value): string
    {
        $value = strtolower(trim((string) $value));
        return preg_replace('/[^a-z0-9]+/', '', $value) ?: '';
    }

    private function findOrderByWaybillDirect(string $waybillNumber): ?Order
    {
        $order = Order::query()
            ->where('waybill_number', $waybillNumber)
            ->orWhere('courier_waybill_id', $waybillNumber)
            ->orWhere('order_number', $waybillNumber)
            ->orderByDesc('id')
            ->first();

        if ($order) {
            return $order;
        }

        $waybill = Waybill::query()->where('waybill_number', $waybillNumber)->first();
        if (!$waybill) {
            return null;
        }

        return Order::query()->where('id', $waybill->order_id)->first();
    }

    private function hasRecoveryContext(array $references, array $response): bool
    {
        if (!empty($references)) {
            return true;
        }

        $context = $this->extractRecipientContext($response);
        return !empty($context['phones']) || !empty($context['order_date']) || $context['name'] !== '' || $context['city'] !== '';
    }
}