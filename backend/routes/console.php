<?php

use App\Models\CourierWebhookEvent;
use App\Models\Order;
use App\Models\Waybill;
use App\Services\CourierWebhookReplayService;
use App\Services\CreditService;
use App\Services\FardarFinanceSyncService;
use App\Services\FardarStatusSyncService;
use App\Services\FardarWebhookRecoveryService;
use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

Artisan::command('fardar:import-waybill-map {path=storage/app/fardar_waybill_map.csv} {--seller_id=} {--limit=0}', function () {
    $pathArg = (string) $this->argument('path');
    $hasWindowsDrivePrefix = strlen($pathArg) >= 2 && ctype_alpha($pathArg[0]) && $pathArg[1] === ':';
    $path = str_starts_with($pathArg, DIRECTORY_SEPARATOR) || $hasWindowsDrivePrefix
        ? $pathArg
        : base_path($pathArg);

    if (!is_file($path)) {
        $this->error("CSV not found: {$path}");
        return self::FAILURE;
    }

    $sellerId = $this->option('seller_id');
    $sellerId = is_numeric($sellerId) ? (int) $sellerId : null;
    $limit = max(0, (int) $this->option('limit'));

    $handle = fopen($path, 'r');
    if (!$handle) {
        $this->error("Unable to open CSV: {$path}");
        return self::FAILURE;
    }

    $header = fgetcsv($handle);
    $normalize = function (?string $value): string {
        $value = strtolower(trim((string) $value));
        return preg_replace('/[^a-z0-9]+/', '_', $value) ?: '';
    };
    $normalizePhone = function (?string $value): string {
        return preg_replace('/\D+/', '', (string) $value) ?: '';
    };
    $normalizeText = function (?string $value): string {
        $value = strtolower(trim((string) $value));
        return preg_replace('/[^a-z0-9]+/', '', $value) ?: '';
    };
    $phoneVariants = function (string $phone) {
        $variants = array_filter([$phone]);

        if (str_starts_with($phone, '94') && strlen($phone) === 11) {
            $variants[] = '0' . substr($phone, 2);
        }

        if (str_starts_with($phone, '0') && strlen($phone) === 10) {
            $variants[] = '94' . substr($phone, 1);
        }

        return array_values(array_unique($variants));
    };

    $headers = array_map($normalize, $header ?: []);
    $findIndex = function (array $candidates) use ($headers) {
        foreach ($candidates as $candidate) {
            $index = array_search($candidate, $headers, true);
            if ($index !== false) {
                return $index;
            }
        }
        return false;
    };

    $waybillIndex = $findIndex(['waybill_id', 'waybill', 'awb', 'tracking_number']);
    $orderIndex = $findIndex(['order_id', 'order_number', 'reference', 'merchant_ref', 'merchant_reference']);
    $orderDateIndex = $findIndex(['order_date', 'created_date', 'created_at', 'date']);
    $recipientNameIndex = $findIndex(['recipient_name', 'customer_name', 'consignee_name']);
    $recipientPhone1Index = $findIndex(['recipient_contact_number_1', 'recipient_contact_1', 'customer_phone_1', 'phone_1']);
    $recipientPhone2Index = $findIndex(['recipient_contact_number_2', 'recipient_contact_2', 'customer_phone_2', 'phone_2']);
    $recipientCityIndex = $findIndex(['recipient_city', 'city', 'city_name']);

    if ($waybillIndex === false || $orderIndex === false) {
        fclose($handle);
        $this->error('CSV must contain WAYBILL ID and ORDER ID / ORDER NUMBER columns.');
        $this->line('Detected headers: ' . implode(', ', $headers));
        return self::FAILURE;
    }

    $updated = 0;
    $createdWaybills = 0;
    $missing = 0;
    $unchanged = 0;
    $processed = 0;
    $matchedById = 0;
    $matchedByOrderNumber = 0;
    $matchedByPattern = 0;
    $matchedByPhoneDate = 0;
    $ambiguous = 0;
    $conflicts = 0;
    $conflictSamples = [];

    while (($row = fgetcsv($handle)) !== false) {
        if ($limit > 0 && $processed >= $limit) {
            break;
        }

        $processed++;
        $waybill = trim((string) ($row[$waybillIndex] ?? ''));
        $orderRef = trim((string) ($row[$orderIndex] ?? ''));
        $orderDate = trim((string) ($row[$orderDateIndex] ?? ''));
        $recipientName = trim((string) ($row[$recipientNameIndex] ?? ''));
        $recipientCity = trim((string) ($row[$recipientCityIndex] ?? ''));
        $recipientPhone1 = $normalizePhone((string) ($row[$recipientPhone1Index] ?? ''));
        $recipientPhone2 = $normalizePhone((string) ($row[$recipientPhone2Index] ?? ''));

        if ($waybill === '' || $orderRef === '') {
            continue;
        }

        $order = Order::query()
            ->when($sellerId, fn ($query) => $query->where('seller_id', $sellerId))
            ->where('order_number', $orderRef)
            ->first();

        if ($order) {
            $matchedByOrderNumber++;
        }

        if (!$order && ctype_digit($orderRef)) {
            $order = Order::query()
                ->when($sellerId, fn ($query) => $query->where('seller_id', $sellerId))
                ->whereKey((int) $orderRef)
                ->first();

            if ($order) {
                $matchedById++;
            }
        }

        if (!$order && ctype_digit($orderRef)) {
            $paddedRef = str_pad($orderRef, 6, '0', STR_PAD_LEFT);

            $order = Order::query()
                ->when($sellerId, fn ($query) => $query->where('seller_id', $sellerId))
                ->where(function ($query) use ($orderRef, $paddedRef) {
                    $query->where('order_number', 'like', "COD-%-{$paddedRef}")
                        ->orWhere('order_number', 'like', "%{$orderRef}");
                })
                ->orderByDesc('id')
                ->first();

            if ($order) {
                $matchedByPattern++;
            }
        }

        if (!$order && $sellerId && $orderDate !== '' && ($recipientPhone1 !== '' || $recipientPhone2 !== '')) {
            try {
                $orderDay = \Illuminate\Support\Carbon::parse($orderDate)->toDateString();
            } catch (\Throwable $exception) {
                $orderDay = null;
            }

            if ($orderDay) {
                $phoneCandidates = array_values(array_unique(array_merge(
                    $phoneVariants($recipientPhone1),
                    $phoneVariants($recipientPhone2),
                )));

                if ($phoneCandidates !== []) {
                    $candidateQuery = Order::query()
                        ->where('seller_id', $sellerId)
                        ->whereDate('created_at', $orderDay)
                        ->where(function ($query) use ($phoneCandidates) {
                            foreach ($phoneCandidates as $phoneCandidate) {
                                $query->orWhere('customer_phone', $phoneCandidate)
                                    ->orWhere('customer_alt_phone', $phoneCandidate)
                                    ->orWhere('customer_phone_2', $phoneCandidate);
                            }
                        });

                    $candidates = $candidateQuery->orderByDesc('id')->get();

                    if ($candidates->count() > 1) {
                        $normalizedRecipientName = $normalizeText($recipientName);
                        $normalizedRecipientCity = $normalizeText($recipientCity);

                        if ($normalizedRecipientName !== '') {
                            $nameMatches = $candidates->filter(function (Order $candidate) use ($normalizeText, $normalizedRecipientName) {
                                return $normalizeText($candidate->customer_name) === $normalizedRecipientName;
                            })->values();

                            if ($nameMatches->count() === 1) {
                                $candidates = $nameMatches;
                            } elseif ($nameMatches->count() > 1) {
                                $candidates = $nameMatches;
                            }
                        }

                        if ($candidates->count() > 1 && $normalizedRecipientCity !== '') {
                            $cityMatches = $candidates->filter(function (Order $candidate) use ($normalizeText, $normalizedRecipientCity) {
                                return $normalizeText($candidate->customer_city) === $normalizedRecipientCity;
                            })->values();

                            if ($cityMatches->count() === 1) {
                                $candidates = $cityMatches;
                            } elseif ($cityMatches->count() > 1) {
                                $candidates = $cityMatches;
                            }
                        }
                    }

                    if ($candidates->count() === 1) {
                        $order = $candidates->first();
                        $matchedByPhoneDate++;
                    } elseif ($candidates->count() > 1) {
                        $ambiguous++;
                    }
                }
            }
        }

        if (!$order) {
            $missing++;
            continue;
        }

        $conflictingOrder = Order::query()
            ->where('id', '!=', $order->id)
            ->where(function ($query) use ($waybill) {
                $query->where('waybill_number', $waybill)
                    ->orWhere('courier_waybill_id', $waybill);
            })
            ->first(['id', 'order_number']);

        $conflictingWaybill = Waybill::query()
            ->where('order_id', '!=', $order->id)
            ->where(function ($query) use ($waybill) {
                $query->where('waybill_number', $waybill)
                    ->orWhere('barcode', $waybill);
            })
            ->first(['order_id', 'waybill_number']);

        if ($conflictingOrder || $conflictingWaybill) {
            $conflicts++;

            if (count($conflictSamples) < 20) {
                $conflictSamples[] = [
                    'waybill' => $waybill,
                    'target_order_id' => $order->id,
                    'target_order_number' => $order->order_number,
                    'conflicting_order_id' => $conflictingOrder->id ?? $conflictingWaybill->order_id ?? null,
                    'conflicting_order_number' => $conflictingOrder->order_number ?? null,
                ];
            }

            continue;
        }

        $dirty = false;
        if (trim((string) $order->waybill_number) === '') {
            $order->waybill_number = $waybill;
            $dirty = true;
        }
        if (trim((string) $order->courier_waybill_id) === '') {
            $order->courier_waybill_id = $waybill;
            $dirty = true;
        }
        if (trim((string) $order->courier_name) === '') {
            $order->courier_name = 'fardar';
            $dirty = true;
        }

        if ($dirty) {
            $order->save();
            $updated++;
        } else {
            $unchanged++;
        }

        $waybillModel = Waybill::firstOrNew(['order_id' => $order->id]);
        $wasExistingWaybill = $waybillModel->exists;
        if (trim((string) $waybillModel->waybill_number) === '') {
            $waybillModel->waybill_number = $waybill;
        }
        if (trim((string) $waybillModel->barcode) === '') {
            $waybillModel->barcode = $waybill;
        }
        $waybillModel->courier_response = $waybillModel->courier_response ?: ['source' => 'fardar_csv_import'];
        $waybillModel->generated_at = $waybillModel->generated_at ?: now();
        $waybillModel->save();

        if (!$wasExistingWaybill) {
            $createdWaybills++;
        }
    }

    fclose($handle);

    $this->info("processed={$processed} updated_orders={$updated} unchanged_orders={$unchanged} created_waybills={$createdWaybills} missing_orders={$missing} ambiguous={$ambiguous} conflicts={$conflicts} matched_by_id={$matchedById} matched_by_order_number={$matchedByOrderNumber} matched_by_pattern={$matchedByPattern} matched_by_phone_date={$matchedByPhoneDate}");

    foreach ($conflictSamples as $sample) {
        $this->warn('conflict waybill=' . $sample['waybill']
            . ' target_order_id=' . $sample['target_order_id']
            . ' target_order_number=' . $sample['target_order_number']
            . ' existing_order_id=' . ($sample['conflicting_order_id'] ?? 'unknown')
            . ' existing_order_number=' . ($sample['conflicting_order_number'] ?? 'unknown'));
    }

    return self::SUCCESS;
})->purpose('Import Fardar CSV waybill/order mappings into orders and waybills tables');

Artisan::command('fardar:recover-unmatched-webhooks {--waybill=} {--limit=100}', function () {
    $waybill = trim((string) $this->option('waybill'));
    $limit = max(1, (int) $this->option('limit'));

    $events = CourierWebhookEvent::query()
        ->where('decision', 'order_not_found')
        ->whereNotNull('waybill_number')
        ->when($waybill !== '', fn ($query) => $query->where('waybill_number', $waybill))
        ->orderByDesc('id')
        ->get()
        ->unique('waybill_number')
        ->take($limit)
        ->values();

    if ($events->isEmpty()) {
        $this->warn('No unmatched webhook events found for recovery.');
        return self::SUCCESS;
    }

    $recoveryService = app(FardarWebhookRecoveryService::class);
    $statusSyncService = app(FardarStatusSyncService::class);

    $recovered = 0;
    $stillMissing = 0;
    $syncedSellers = [];

    foreach ($events as $event) {
        $this->line("Attempting recovery for {$event->waybill_number}...");

        $order = $recoveryService->recoverOrderByWaybill((string) $event->waybill_number, 'artisan_unmatched_webhook_recovery');

        if (!$order) {
            $stillMissing++;
            $this->line("missing {$event->waybill_number}");
            continue;
        }

        CourierWebhookEvent::query()
            ->where('waybill_number', $event->waybill_number)
            ->whereNull('order_id')
            ->update([
                'order_id' => $order->id,
                'decision' => 'recovered_by_lookup',
                'note' => 'Recovered via artisan unmatched webhook replay',
            ]);

        $recovered++;
        $syncedSellers[$order->seller_id] = true;
        $this->info("recovered {$event->waybill_number} => order {$order->order_number} (seller {$order->seller_id})");
    }

    $synced = 0;
    foreach (array_keys($syncedSellers) as $sellerId) {
        $result = $statusSyncService->syncForSeller((int) $sellerId, 300);
        $synced++;
        $this->line("synced seller {$sellerId}: processed=" . ($result['processed'] ?? 0) . ' updated=' . ($result['updated'] ?? 0) . ' unchanged=' . ($result['unchanged'] ?? 0) . ' errors=' . ($result['errors'] ?? 0));
    }

    $this->info("done recovered={$recovered} missing={$stillMissing} sellers_synced={$synced}");
    return self::SUCCESS;
})->purpose('Recover unmatched Fardar webhook waybills and sync statuses for recovered sellers');

Artisan::command('courier:replay-unmatched-webhooks {--waybill=} {--limit=100}', function () {
    $summary = app(CourierWebhookReplayService::class)->replay(
        (int) $this->option('limit'),
        trim((string) $this->option('waybill')) ?: null,
    );

    $this->info('processed=' . ($summary['processed'] ?? 0)
        . ' replayed=' . ($summary['replayed'] ?? 0)
        . ' still_missing=' . ($summary['still_missing'] ?? 0)
        . ' failed=' . ($summary['failed'] ?? 0));

    return self::SUCCESS;
})->purpose('Replay historical courier webhook events that were previously unmatched');

Artisan::command('seller:migrate-orders {--from=300016} {--to=1165406} {--dry-run}', function () {
    $fromId = (int) $this->option('from');
    $toId   = (int) $this->option('to');
    $dryRun = (bool) $this->option('dry-run');

    if ($fromId === $toId) {
        $this->error('--from and --to must be different seller IDs.');
        return self::FAILURE;
    }

    $fromUser = \App\Models\User::find($fromId, ['id', 'name', 'email', 'business_name']);
    $toUser   = \App\Models\User::find($toId,   ['id', 'name', 'email', 'business_name']);

    if (!$fromUser) {
        $this->error("Source seller (--from={$fromId}) not found.");
        return self::FAILURE;
    }
    if (!$toUser) {
        $this->error("Target seller (--to={$toId}) not found.");
        return self::FAILURE;
    }

    $this->line("FROM: [{$fromId}] {$fromUser->name} <{$fromUser->email}> / {$fromUser->business_name}");
    $this->line("TO:   [{$toId}] {$toUser->name} <{$toUser->email}> / {$toUser->business_name}");
    $this->line($dryRun ? '** DRY-RUN mode — no changes will be made **' : '** LIVE mode — changes will be applied **');
    $this->line('');

    // Tables with a direct seller_id column (bulk UPDATE is safe)
    $bulkTables = [
        'orders',
        'products',
        'expenses',
        'general_payments',
        'marketing_expenses',
        'grns',
        'inventory_returns',
        'cod_payment_entries',
        'sms_gateway_requests',
        'contacts',
        'notes',
        'stores',
        'store_users',
        'sms_configs',
        'waybill_ranges',
        'customer_reviews',
    ];

    $totals = [];

    foreach ($bulkTables as $table) {
        if (!\Illuminate\Support\Facades\Schema::hasTable($table)) {
            $this->warn("  [skip] {$table} — table does not exist");
            continue;
        }

        $col = ($table === 'seller_courier_accounts') ? 'user_id' : 'seller_id';
        if (!\Illuminate\Support\Facades\Schema::hasColumn($table, $col)) {
            $this->warn("  [skip] {$table} — column {$col} not found");
            continue;
        }

        $count = \Illuminate\Support\Facades\DB::table($table)->where($col, $fromId)->count();
        $totals[$table] = $count;

        if ($count === 0) {
            $this->line("  [none] {$table}");
            continue;
        }

        if ($dryRun) {
            $this->info("  [would update] {$table}: {$count} rows");
        } else {
            \Illuminate\Support\Facades\DB::table($table)->where($col, $fromId)->update([$col => $toId]);
            $this->info("  [updated] {$table}: {$count} rows");
        }
    }

    // seller_courier_accounts has a UNIQUE constraint on user_id — handle carefully
    if (\Illuminate\Support\Facades\Schema::hasTable('seller_courier_accounts')) {
        $fromAccount = \Illuminate\Support\Facades\DB::table('seller_courier_accounts')->where('user_id', $fromId)->first();
        $toAccount   = \Illuminate\Support\Facades\DB::table('seller_courier_accounts')->where('user_id', $toId)->first();

        if ($fromAccount && !$toAccount) {
            if ($dryRun) {
                $this->info("  [would update] seller_courier_accounts: reassign user_id {$fromId} → {$toId}");
            } else {
                \Illuminate\Support\Facades\DB::table('seller_courier_accounts')
                    ->where('user_id', $fromId)
                    ->update(['user_id' => $toId]);
                $this->info("  [updated] seller_courier_accounts: user_id {$fromId} → {$toId}");
            }
        } elseif ($fromAccount && $toAccount) {
            if ($dryRun) {
                $this->warn("  [conflict] seller_courier_accounts: both sellers have an account — source row will be DELETED after migration");
            } else {
                \Illuminate\Support\Facades\DB::table('seller_courier_accounts')->where('user_id', $fromId)->delete();
                $this->warn("  [deleted] seller_courier_accounts: source row removed (target already had one)");
            }
        } else {
            $this->line("  [none] seller_courier_accounts — source has no row");
        }
    }

    // seller_sms_gateways has a UNIQUE constraint on seller_id — handle carefully
    if (\Illuminate\Support\Facades\Schema::hasTable('seller_sms_gateways')) {
        $fromGw = \Illuminate\Support\Facades\DB::table('seller_sms_gateways')->where('seller_id', $fromId)->first();
        $toGw   = \Illuminate\Support\Facades\DB::table('seller_sms_gateways')->where('seller_id', $toId)->first();

        if ($fromGw && !$toGw) {
            if ($dryRun) {
                $this->info("  [would update] seller_sms_gateways: reassign seller_id {$fromId} → {$toId}");
            } else {
                \Illuminate\Support\Facades\DB::table('seller_sms_gateways')
                    ->where('seller_id', $fromId)
                    ->update(['seller_id' => $toId]);
                $this->info("  [updated] seller_sms_gateways: seller_id {$fromId} → {$toId}");
            }
        } elseif ($fromGw && $toGw) {
            if ($dryRun) {
                $this->warn("  [conflict] seller_sms_gateways: both sellers have a gateway row — source row will be DELETED after migration");
            } else {
                \Illuminate\Support\Facades\DB::table('seller_sms_gateways')->where('seller_id', $fromId)->delete();
                $this->warn("  [deleted] seller_sms_gateways: source row removed (target already had one)");
            }
        } else {
            $this->line("  [none] seller_sms_gateways — source has no row");
        }
    }

    $this->line('');
    $total = array_sum($totals);

    if ($dryRun) {
        $this->info("DRY-RUN complete. {$total} rows would be migrated across " . count(array_filter($totals)) . " tables.");
        $this->line("Re-run without --dry-run to apply: php artisan seller:migrate-orders --from={$fromId} --to={$toId}");
    } else {
        $this->info("Migration complete. {$total} rows migrated across " . count(array_filter($totals)) . " tables.");
        $this->line("Remaining orders for seller {$fromId}: " . \Illuminate\Support\Facades\DB::table('orders')->where('seller_id', $fromId)->count());
        $this->line("Orders now for seller {$toId}: " . \Illuminate\Support\Facades\DB::table('orders')->where('seller_id', $toId)->count());
    }

    return self::SUCCESS;
})->purpose('Migrate all orders and related data from one seller ID to another');

// ---------------------------------------------------------------------------
// seller:merge-orders-window — Merge orders from two seller IDs into one target
// only for a specific date window. Scope can be created_at or activity fields
// (created_at/dispatched_at/delivered_at/returned_at). Safe for live use with dry-run
// preview and automatic backup table creation.
// Usage:
// php artisan seller:merge-orders-window --seller_a=300015 --seller_b=1165406 --target=1165406 --start=2026-04-24 --end=today --dry-run
// php artisan seller:merge-orders-window --seller_a=300015 --seller_b=1165406 --target=1165406 --start=2026-04-24 --end=today
// php artisan seller:merge-orders-window --seller_a=300015 --seller_b=1165406 --target=1165406 --start=2026-04-24 --end=today --scope=activity --dry-run
// ---------------------------------------------------------------------------
Artisan::command('seller:merge-orders-window {--seller_a=300015} {--seller_b=1165406} {--target=1165406} {--start=2026-04-24} {--end=today} {--scope=created} {--dry-run}', function () {
    $sellerA = (int) $this->option('seller_a');
    $sellerB = (int) $this->option('seller_b');
    $target  = (int) $this->option('target');
    $dryRun  = (bool) $this->option('dry-run');

    if ($sellerA === $sellerB) {
        $this->error('--seller_a and --seller_b must be different seller IDs.');
        return self::FAILURE;
    }

    if (!in_array($target, [$sellerA, $sellerB], true)) {
        $this->error('--target must be one of --seller_a or --seller_b.');
        return self::FAILURE;
    }

    $startArg = trim((string) $this->option('start'));
    $endArg   = trim((string) $this->option('end'));
    $scope    = strtolower(trim((string) $this->option('scope')));

    if (!in_array($scope, ['created', 'activity'], true)) {
        $this->error("Invalid --scope value '{$scope}'. Use 'created' or 'activity'.");
        return self::FAILURE;
    }

    try {
        $start = Carbon::parse($startArg)->startOfDay();
        $end   = ($endArg === '' || strtolower($endArg) === 'today')
            ? now()->endOfDay()
            : Carbon::parse($endArg)->endOfDay();
    } catch (\Throwable $e) {
        $this->error('Invalid --start or --end date. Use format like 2026-04-24 or today.');
        return self::FAILURE;
    }

    if ($end->lt($start)) {
        $this->error('--end must be greater than or equal to --start.');
        return self::FAILURE;
    }

    $fromSeller = $target === $sellerA ? $sellerB : $sellerA;

    $applyWindow = function ($query) use ($scope, $start, $end) {
        if ($scope === 'activity') {
            return $query->where(function ($window) use ($start, $end) {
                $window->whereBetween('created_at', [$start, $end])
                    ->orWhereBetween('dispatched_at', [$start, $end])
                    ->orWhereBetween('delivered_at', [$start, $end])
                    ->orWhereBetween('returned_at', [$start, $end]);
            });
        }

        return $query->whereBetween('created_at', [$start, $end]);
    };

    $baseQuery = \App\Models\Order::query()
        ->whereIn('seller_id', [$sellerA, $sellerB]);

    $applyWindow($baseQuery);

    $totalInWindow = (clone $baseQuery)->count();
    $targetCount   = (clone $baseQuery)->where('seller_id', $target)->count();
    $moveCount     = (clone $baseQuery)->where('seller_id', $fromSeller)->count();

    $this->line("Window: {$start->toDateTimeString()} -> {$end->toDateTimeString()}");
    $this->line("Scope  : {$scope}");
    $this->line("Seller A: {$sellerA}");
    $this->line("Seller B: {$sellerB}");
    $this->line("Target : {$target}");
    $this->line("Rows in window (A+B): {$totalInWindow}");
    $this->line("Already under target: {$targetCount}");
    $this->line("Would move from {$fromSeller} -> {$target}: {$moveCount}");

    $preview = (clone $baseQuery)
        ->orderBy('id')
        ->limit(20)
        ->get(['id', 'seller_id', 'order_number', 'waybill_number', 'courier_waybill_id', 'status', 'created_at', 'delivered_at']);

    if ($preview->isNotEmpty()) {
        $this->line('Preview (first 20 rows):');
        foreach ($preview as $row) {
            $wb = $row->waybill_number ?: ($row->courier_waybill_id ?: '-');
            $delivered = $row->delivered_at ?: '-';
            $this->line("  {$row->id} | seller={$row->seller_id} | {$row->order_number} | {$wb} | {$row->status} | created={$row->created_at} | delivered={$delivered}");
        }
    }

    if ($dryRun) {
        $this->info('[DRY-RUN] No changes were made.');
        $this->line('Run again without --dry-run to apply merge and waybill backfill.');
        return self::SUCCESS;
    }

    if ($moveCount === 0) {
        $this->warn('Nothing to move in the selected window.');
        return self::SUCCESS;
    }

    $timestamp = now()->format('Ymd_His');
    $backupTable = "orders_merge_window_backup_{$timestamp}";
    $movedRows = 0;
    $waybillBackfilled = 0;

    if ($scope === 'activity') {
        $windowSql = '(o.created_at BETWEEN ? AND ? OR o.dispatched_at BETWEEN ? AND ? OR o.delivered_at BETWEEN ? AND ? OR o.returned_at BETWEEN ? AND ?)';
        $windowParams = [
            $start->toDateTimeString(), $end->toDateTimeString(),
            $start->toDateTimeString(), $end->toDateTimeString(),
            $start->toDateTimeString(), $end->toDateTimeString(),
            $start->toDateTimeString(), $end->toDateTimeString(),
        ];
    } else {
        $windowSql = 'o.created_at BETWEEN ? AND ?';
        $windowParams = [$start->toDateTimeString(), $end->toDateTimeString()];
    }

    // Create one-off backup table and copy candidate rows outside transaction.
    // Some engines (TiDB/MySQL) auto-commit on DDL and break active transactions.
    \Illuminate\Support\Facades\DB::statement("CREATE TABLE {$backupTable} LIKE orders");
    $backupWindowSql = str_replace('o.', '', $windowSql);
    \Illuminate\Support\Facades\DB::insert(
        "INSERT INTO {$backupTable} SELECT * FROM orders WHERE seller_id IN (?, ?) AND {$backupWindowSql}",
        array_merge([$sellerA, $sellerB], $windowParams)
    );

    // Perform data mutations in transaction.
    \Illuminate\Support\Facades\DB::beginTransaction();
    try {
        // Move only rows from non-target seller to target seller.
        $updateWindowSql = str_replace('o.', '', $windowSql);
        $movedRows = \Illuminate\Support\Facades\DB::update(
            "UPDATE orders SET seller_id = ? WHERE seller_id = ? AND {$updateWindowSql}",
            array_merge([$target, $fromSeller], $windowParams)
        );

        // Backfill missing waybill fields from waybills table for merged window.
        $waybillBackfilled = \Illuminate\Support\Facades\DB::update(
            "UPDATE orders o
             LEFT JOIN waybills w ON w.order_id = o.id
             SET
               o.waybill_number = COALESCE(NULLIF(o.waybill_number, ''), w.waybill_number),
               o.courier_waybill_id = COALESCE(NULLIF(o.courier_waybill_id, ''), w.waybill_number, w.barcode)
             WHERE o.seller_id = ?
               AND {$windowSql}
               AND (
                 o.waybill_number IS NULL OR o.waybill_number = ''
                 OR o.courier_waybill_id IS NULL OR o.courier_waybill_id = ''
               )",
            array_merge([$target], $windowParams)
        );

        \Illuminate\Support\Facades\DB::commit();
    } catch (\Throwable $e) {
        \Illuminate\Support\Facades\DB::rollBack();
        throw $e;
    }

        $postTargetQuery = \App\Models\Order::where('seller_id', $target);
        $applyWindow($postTargetQuery);
        $postTargetCount = $postTargetQuery->count();

        $postSourceQuery = \App\Models\Order::where('seller_id', $fromSeller);
        $applyWindow($postSourceQuery);
        $postSourceCount = $postSourceQuery->count();

    $this->info('Merge completed successfully.');
    $this->line("Backup table: {$backupTable}");
    $this->line("Rows moved to target: {$movedRows}");
    $this->line("Rows waybill-backfilled: {$waybillBackfilled}");
    $this->line("Post-merge target window rows: {$postTargetCount}");
    $this->line("Post-merge source window rows: {$postSourceCount}");

    return self::SUCCESS;
})->purpose('Merge orders from two seller IDs into one target within a date/activity window (with backup + waybill backfill)');

// ---------------------------------------------------------------------------
// fardar:force-status — Manually fix a single order's status by waybill number.
// Usage: php artisan fardar:force-status API3632182 cancelled
//        php artisan fardar:force-status API3583475 delivered
// ---------------------------------------------------------------------------
Artisan::command('fardar:force-status {waybill} {status} {--dry-run}', function () {
    $waybillNumber = trim((string) $this->argument('waybill'));
    $targetStatus  = strtolower(trim((string) $this->argument('status')));
    $dryRun        = (bool) $this->option('dry-run');

    $allowed = ['pending','processing','dispatched','in_transit','out_for_delivery','delivered','returned','cancelled'];
    if (!in_array($targetStatus, $allowed, true)) {
        $this->error("Invalid status '{$targetStatus}'. Allowed: " . implode(', ', $allowed));
        return self::FAILURE;
    }

    $order = \App\Models\Order::where('waybill_number', $waybillNumber)
        ->orWhere('courier_waybill_id', $waybillNumber)
        ->orWhere('order_number', $waybillNumber)
        ->first();

    if (!$order) {
        $waybill = \App\Models\Waybill::where('waybill_number', $waybillNumber)->first();
        if ($waybill) {
            $order = \App\Models\Order::find($waybill->order_id);
        }
    }

    if (!$order) {
        $this->error("No order found for waybill/order number: {$waybillNumber}");
        return self::FAILURE;
    }

    $this->line("Order: #{$order->order_number} (id={$order->id})");
    $this->line("Current status : {$order->status}");
    $this->line("Target  status : {$targetStatus}");

    if ($order->status === $targetStatus) {
        $this->warn("Status is already '{$targetStatus}'. No change needed.");
        return self::SUCCESS;
    }

    if ($dryRun) {
        $this->info("[DRY-RUN] Would update order #{$order->order_number} from '{$order->status}' → '{$targetStatus}'");
        return self::SUCCESS;
    }

    $updates = ['status' => $targetStatus];
    $now = now();
    if ($targetStatus === 'dispatched'  && !$order->dispatched_at)  { $updates['dispatched_at']  = $now; }
    if ($targetStatus === 'delivered'   && !$order->delivered_at)   { $updates['delivered_at']   = $now; }
    if ($targetStatus === 'returned'    && !$order->returned_at)    { $updates['returned_at']    = $now; }
    if ($targetStatus === 'cancelled'   && !$order->cancelled_at)   { $updates['cancelled_at']   = $now; }

    $from = $order->status;
    $order->update($updates);

    \App\Models\OrderStatusLog::create([
        'order_id'    => $order->id,
        'from_status' => $from,
        'to_status'   => $targetStatus,
        'note'        => 'Manual status fix via fardar:force-status command',
        'changed_by'  => null,
        'source'      => 'manual_fix',
    ]);

    $this->info("Updated order #{$order->order_number}: '{$from}' → '{$targetStatus}'");
    return self::SUCCESS;
})->purpose('Manually force-update an order status by waybill number (admin use only)');

// ---------------------------------------------------------------------------
// fardar:raw-check — Query Fardar API for a waybill and show the raw response.
// Usage: php artisan fardar:raw-check API3583475 --seller_id=1165406
// ---------------------------------------------------------------------------
Artisan::command('fardar:raw-check {waybill} {--seller_id=1165406}', function () {
    $waybillNumber = trim((string) $this->argument('waybill'));
    $sellerId      = (int) $this->option('seller_id');

    $account = \App\Models\SellerCourierAccount::where('user_id', $sellerId)
        ->where('is_active', true)
        ->first();

    if (!$account) {
        $this->error("No active courier account found for seller_id={$sellerId}");
        return self::FAILURE;
    }

    $this->line("Querying Fardar API for waybill: {$waybillNumber}");
    $this->line("Using client_id: {$account->client_id}");

    $payload = [
        'client_id' => trim((string) $account->client_id),
        'api_key'   => trim((string) $account->api_key),
        'waybill_id'=> $waybillNumber,
    ];

    foreach ([
        'existing_waybill_api_v1' => 'https://www.fdedomestic.com/api/parcel/existing_waybill_api_v1.php',
        'track_api_v1' => 'https://www.fdedomestic.com/api/parcel/track_api_v1.php',
    ] as $label => $endpoint) {
        $response = \Illuminate\Support\Facades\Http::asForm()->timeout(20)->post($endpoint, $payload);

        $this->line("\nEndpoint: {$label}");
        $this->line("HTTP Status: " . $response->status());
        $this->line("Raw response body:");
        $this->line($response->body());

        $body = $response->json();
        if (is_array($body)) {
            $this->line("Decoded fields:");
            foreach ($body as $k => $v) {
                $this->line("  {$k} = " . (is_string($v) || is_numeric($v) ? $v : json_encode($v)));
            }
        }
    }

    // Also show the order current status
    $order = \App\Models\Order::where('waybill_number', $waybillNumber)
        ->orWhere('courier_waybill_id', $waybillNumber)
        ->first();
    if ($order) {
        $this->line("\nLocal order:");
        $this->line("  order_number = {$order->order_number}");
        $this->line("  status       = {$order->status}");
        $this->line("  updated_at   = {$order->updated_at}");
    } else {
        $this->warn("\nNo local order found for this waybill.");
    }

    return self::SUCCESS;
})->purpose('Query Fardar API for a waybill and show raw response + local order status');

// ---------------------------------------------------------------------------
// fardar:bulk-force-reconcile — Bulk reconcile dispatched/in_transit orders
// with waybill numbers by querying Fardar API for each.
// Usage: php artisan fardar:bulk-force-reconcile --seller_id=1165406 --dry-run
// ---------------------------------------------------------------------------
Artisan::command('fardar:bulk-force-reconcile {--seller_id=1165406} {--dry-run} {--limit=50}', function () {
    $sellerId = (int) $this->option('seller_id');
    $dryRun   = (bool) $this->option('dry-run');
    $limit    = max(1, (int) $this->option('limit'));

    $account = \App\Models\SellerCourierAccount::where('user_id', $sellerId)
        ->where('is_active', true)
        ->first();

    if (!$account) {
        $this->error("No active courier account for seller_id={$sellerId}");
        return self::FAILURE;
    }

    $orders = \App\Models\Order::where('seller_id', $sellerId)
        ->whereNotNull('waybill_number')
        ->whereIn('status', ['dispatched', 'in_transit', 'out_for_delivery'])
        ->orderBy('updated_at')
        ->limit($limit)
        ->get();

    $this->line("Found {$orders->count()} orders to check (limit={$limit})");

    $statusPriority = [
        'pending'=>0,'processing'=>1,'dispatched'=>2,'in_transit'=>3,
        'out_for_delivery'=>4,'delivered'=>5,'returned'=>6,'cancelled'=>6,
    ];

    $statusMap = [
        'waiting'=>'dispatched','waiting_parcel'=>'dispatched','pickup'=>'dispatched',
        'picked_up'=>'dispatched','accepted'=>'dispatched','dispatch'=>'dispatched',
        'dispatched'=>'dispatched','dispatch_to_deliver'=>'dispatched',
        'transferred'=>'in_transit','transfer'=>'in_transit','in_transit'=>'in_transit',
        'transit'=>'in_transit','on_the_way'=>'in_transit','received_to_hub'=>'in_transit',
        'out_for_delivery'=>'out_for_delivery','deliver_parcel'=>'out_for_delivery',
        'deliver'=>'delivered','delivered'=>'delivered','delivery_complete'=>'delivered',
        'complete'=>'delivered','completed'=>'delivered','success'=>'delivered',
        'return'=>'returned','returned'=>'returned','failed'=>'returned',
        'failed_to_deliver'=>'returned','undelivered'=>'returned',
        'removed'=>'cancelled','cancelled'=>'cancelled','cancel'=>'cancelled',
    ];

    $updated = 0; $skipped = 0; $noStatus = 0; $errors = 0;

    foreach ($orders as $order) {
        try {
            $response = \Illuminate\Support\Facades\Http::asForm()->timeout(15)->post(
                'https://www.fdedomestic.com/api/parcel/existing_waybill_api_v1.php',
                [
                    'client_id'  => trim((string) $account->client_id),
                    'api_key'    => trim((string) $account->api_key),
                    'waybill_id' => trim((string) $order->waybill_number),
                ]
            );

            $body = $response->json();
            if (!is_array($body)) { $noStatus++; continue; }

            // Try every possible field Fardar might use for status
            $rawStatus = $body['status_name'] ?? $body['current_status'] ?? $body['delivery_status']
                ?? $body['order_status'] ?? $body['event'] ?? $body['parcel_status'] ?? null;

            if (!$rawStatus || is_numeric($rawStatus)) {
                // Sometimes Fardar wraps real status in 'data' array
                if (isset($body['data']) && is_array($body['data'])) {
                    $rawStatus = $body['data']['status_name'] ?? $body['data']['current_status']
                        ?? $body['data']['delivery_status'] ?? $body['data']['status'] ?? null;
                    if (is_numeric($rawStatus)) { $rawStatus = null; }
                }
            }

            // Fallback endpoint that can return parcel_status where existing_waybill API only returns wrapper status (201).
            if (!$rawStatus) {
                $fallback = \Illuminate\Support\Facades\Http::asForm()->timeout(15)->post(
                    'https://www.fdedomestic.com/api/parcel/track_api_v1.php',
                    [
                        'client_id'  => trim((string) $account->client_id),
                        'api_key'    => trim((string) $account->api_key),
                        'waybill_id' => trim((string) $order->waybill_number),
                    ]
                );

                $fallbackBody = $fallback->json();
                if (is_array($fallbackBody)) {
                    $body = $fallbackBody;
                    $rawStatus = $body['status_name'] ?? $body['current_status'] ?? $body['delivery_status']
                        ?? $body['order_status'] ?? $body['event'] ?? $body['parcel_status'] ?? null;

                    if ((!$rawStatus || is_numeric($rawStatus)) && isset($body['data']) && is_array($body['data'])) {
                        $rawStatus = $body['data']['status_name'] ?? $body['data']['current_status']
                            ?? $body['data']['delivery_status'] ?? $body['data']['status'] ?? $body['data']['parcel_status'] ?? null;
                        if (is_numeric($rawStatus)) { $rawStatus = null; }
                    }
                }
            }

            if (!$rawStatus) {
                $this->line("  [{$order->waybill_number}] No readable status from Fardar. Raw: " . json_encode($body));
                $noStatus++;
                continue;
            }

            $normalized = strtolower(trim(preg_replace('/[^a-z0-9]+/i', '_', (string)$rawStatus), '_'));
            $newStatus  = $statusMap[$normalized] ?? null;

            if (!$newStatus) {
                $this->line("  [{$order->waybill_number}] Unknown Fardar status: '{$rawStatus}'");
                $noStatus++;
                continue;
            }

            $currentPriority = $statusPriority[$order->status] ?? 0;
            $newPriority     = $statusPriority[$newStatus] ?? 0;

            if ($newPriority <= $currentPriority && $newStatus === $order->status) {
                $skipped++;
                continue;
            }

            $this->line("  [{$order->waybill_number}] #{$order->order_number}: '{$order->status}' → '{$newStatus}' (fardar: {$rawStatus})");

            if (!$dryRun) {
                $updates = ['status' => $newStatus];
                $now = now();
                if ($newStatus === 'delivered'  && !$order->delivered_at)  { $updates['delivered_at']  = $now; }
                if ($newStatus === 'returned'   && !$order->returned_at)   { $updates['returned_at']   = $now; }
                if ($newStatus === 'cancelled'  && !$order->cancelled_at)  { $updates['cancelled_at']  = $now; }

                $from = $order->status;
                $order->update($updates);

                \App\Models\OrderStatusLog::create([
                    'order_id'    => $order->id,
                    'from_status' => $from,
                    'to_status'   => $newStatus,
                    'note'        => "Bulk reconcile via fardar:bulk-force-reconcile | fardar raw: {$rawStatus}",
                    'changed_by'  => null,
                    'source'      => 'manual_fix',
                ]);
            }

            $updated++;
        } catch (\Throwable $e) {
            $this->warn("  [{$order->waybill_number}] Error: " . $e->getMessage());
            $errors++;
        }
    }

    $this->line('');
    $mode = $dryRun ? '[DRY-RUN] ' : '';
    $this->info("{$mode}Done. Updated={$updated}, Skipped={$skipped}, NoStatus={$noStatus}, Errors={$errors}");

    // Report how many dispatched orders have NO waybill number
    $noWaybill = \App\Models\Order::where('seller_id', $sellerId)
        ->whereIn('status', ['dispatched','in_transit','out_for_delivery'])
        ->whereNull('waybill_number')
        ->count();
    if ($noWaybill > 0) {
        $this->warn("{$noWaybill} dispatched/in_transit/out_for_delivery orders have NO waybill_number — cannot query Fardar for these.");
    }

    return self::SUCCESS;
})->purpose('Bulk reconcile dispatched orders with Fardar API (bypasses scheduler limit issues)');

// ---------------------------------------------------------------------------
// fardar:apply-status-csv — Read a Fardar CSV export (or folder of exports) and update order statuses.
// Columns needed: waybill_id (or waybill, awb) + status (or current_status, delivery_status)
// Usage: php artisan fardar:apply-status-csv storage/app/fardar_export.csv --dry-run
//        php artisan fardar:apply-status-csv storage/app/fardar_folder/ --dry-run   (all CSVs in folder)
// ---------------------------------------------------------------------------
Artisan::command('fardar:apply-status-csv {path=storage/app/fardar_export.csv} {--dry-run} {--seller_id=} {--sync-cx} {--sync-dates} {--backup} {--protect-today} {--create-missing}', function () {
    $pathArg = (string) $this->argument('path');
    $hasWindowsDrivePrefix = strlen($pathArg) >= 2 && ctype_alpha($pathArg[0]) && $pathArg[1] === ':';
    $resolved = str_starts_with($pathArg, DIRECTORY_SEPARATOR) || str_starts_with($pathArg, '/') || $hasWindowsDrivePrefix
        ? $pathArg
        : base_path($pathArg);

    // Build list of files to process (supports single file OR folder of CSVs)
    $filesToProcess = [];
    if (is_dir($resolved)) {
        $found = glob(rtrim($resolved, '/\\') . DIRECTORY_SEPARATOR . '*.csv');
        if (empty($found)) {
            $this->error("No CSV files found in folder: {$resolved}");
            return self::FAILURE;
        }
        sort($found);
        $filesToProcess = $found;
        $this->line("Folder mode: processing " . count($filesToProcess) . " CSV files in: {$resolved}");
    } elseif (is_file($resolved)) {
        $filesToProcess = [$resolved];
    } else {
        $this->error("CSV file or folder not found: {$resolved}");
        return self::FAILURE;
    }

    $dryRun = (bool) $this->option('dry-run');
    $sellerIdOpt = $this->option('seller_id');
    $sellerId = is_numeric($sellerIdOpt) ? (int) $sellerIdOpt : null;
    $syncCx = (bool) $this->option('sync-cx');
    $syncDates = (bool) $this->option('sync-dates');
    $doBackup = (bool) $this->option('backup');
    $protectToday = (bool) $this->option('protect-today');
    $createMissing = (bool) $this->option('create-missing');

    if ($sellerId !== null) { $this->line("Filtering by seller_id: {$sellerId}"); }
    if ($syncCx)   { $this->line('CX sync enabled: yes'); }
    if ($syncDates){ $this->line('Date sync enabled: yes'); }
    if ($protectToday) { $this->line('Protect-today: today\'s dispatched orders will be skipped.'); }
    if ($createMissing) { $this->line('Create-missing enabled: unmatched rows will create local orders.'); }

    if ($createMissing && $sellerId === null) {
        $this->error('--create-missing requires --seller_id so new rows can be assigned to a seller safely.');
        return self::FAILURE;
    }

    // Create DB backup of orders before any changes.
    // TiDB does not support CREATE TABLE ... SELECT, so use CREATE TABLE LIKE + INSERT ... SELECT.
    if ($doBackup && !$dryRun) {
        $ts = now()->format('Ymd_His');
        $backupTable = "orders_csv_fix_backup_{$ts}";

        \Illuminate\Support\Facades\DB::statement("CREATE TABLE `{$backupTable}` LIKE `orders`");

        if ($sellerId !== null) {
            \Illuminate\Support\Facades\DB::statement(
                "INSERT INTO `{$backupTable}` SELECT * FROM `orders` WHERE `seller_id` = ?",
                [$sellerId]
            );
        } else {
            \Illuminate\Support\Facades\DB::statement("INSERT INTO `{$backupTable}` SELECT * FROM `orders`");
        }

        $this->info("Backup created: {$backupTable} (" . \Illuminate\Support\Facades\DB::table($backupTable)->count() . ' rows)');
    }

    $normalize = fn(?string $v): string => strtolower(trim(preg_replace('/[^a-z0-9]+/i', '_', (string)$v), '_'));

    $parseDate = function (?string $raw): ?Carbon {
        $raw = trim((string) $raw);
        if ($raw === '' || $raw === '0000-00-00 00:00:00') { return null; }
        try { return Carbon::parse($raw); } catch (\Throwable $e) { return null; }
    };

    $statusMap = [
        'waiting'=>'dispatched','waiting_parcel'=>'dispatched','pickup'=>'dispatched',
        'picked_up'=>'dispatched','accepted'=>'dispatched','dispatch'=>'dispatched',
        'dispatched'=>'dispatched','dispatch_to_deliver'=>'dispatched',
        'transferred'=>'in_transit','transfer'=>'in_transit','in_transit'=>'in_transit',
        'transit'=>'in_transit','on_the_way'=>'in_transit','received_to_hub'=>'in_transit',
        'received_to_destination'=>'in_transit',
        'out_for_delivery'=>'out_for_delivery','out_of_delivery'=>'out_for_delivery','deliver_parcel'=>'out_for_delivery',
        'deliver'=>'delivered','delivered'=>'delivered','delivery_complete'=>'delivered',
        'complete'=>'delivered','completed'=>'delivered','success'=>'delivered','successful_delivery'=>'delivered',
        'processing'=>'processing','processing_parcel'=>'processing',
        'return'=>'returned','return_parcel'=>'returned','returned'=>'returned',
        'failed'=>'returned','failed_to_deliver'=>'returned','undelivered'=>'returned',
        'return_complete'=>'returned','return_complete_parcel'=>'returned',
        'return_transferred'=>'returned','return_transfer'=>'returned',
        'return_pending'=>'returned','return_pending_parcel'=>'returned',
        'removed'=>'cancelled','cancelled'=>'cancelled','cancel'=>'cancelled',
        // Fardar extended-only events — handled via $extendedStatusMap below
        'reschedule'=>null,'reschedule_parcel'=>null,'rearrange'=>null,'rearranged'=>null,
        'date_changed'=>null,'date_changed_parcel'=>null,'hold'=>null,
    ];

    $extendedStatusMap = [
        'reschedule' => 'rescheduled',
        'reschedule_parcel' => 'rescheduled',
        'rearrange' => 'rearranged',
        'rearranged' => 'rearranged',
        'date_changed' => 'date_changed',
        'date_changed_parcel' => 'date_changed',
        'hold' => 'hold',
    ];

    $statusPriority = [
        'pending'=>0,'processing'=>1,'dispatched'=>2,'in_transit'=>3,
        'out_for_delivery'=>4,'delivered'=>5,'returned'=>6,'cancelled'=>6,
    ];

    $updated = 0; $skipped = 0; $notFound = 0; $unknownStatus = 0;
    $alreadyCorrect = 0; $waybillBackfilled = 0; $cxUpdated = 0; $createdMissing = 0;

    // Process each file (supports single file or all CSVs in a folder)
    foreach ($filesToProcess as $currentFilePath) {
        if (count($filesToProcess) > 1) {
            $this->line("\n--- " . basename($currentFilePath) . " ---");
        }

        $handle = fopen($currentFilePath, 'r');
        if (!$handle) {
            $this->warn("Cannot open: {$currentFilePath} — skipping.");
            continue;
        }

        $rawHeader = fgetcsv($handle);
        $headers = array_map($normalize, $rawHeader ?: []);

        // Find waybill column
        $waybillCol = null;
        foreach (['waybill_id','waybill','awb','tracking_number','tracking_id'] as $candidate) {
            $idx = array_search($candidate, $headers, true);
            if ($idx !== false) { $waybillCol = $idx; break; }
        }
        // Find status column
        $statusCol = null;
        foreach (['current_status','status_name','delivery_status','order_status','status','event','parcel_status'] as $candidate) {
            $idx = array_search($candidate, $headers, true);
            if ($idx !== false) { $statusCol = $idx; break; }
        }
        if ($waybillCol === null || $statusCol === null) {
            fclose($handle);
            $this->warn("Skipping (no waybill/status col): " . basename($currentFilePath));
            $this->line('  Headers found: ' . implode(', ', $headers));
            continue;
        }

        // Optional column detection (by header name — handles files with extra columns)
        $findCol = function (array $candidates) use ($headers): ?int {
            foreach ($candidates as $c) {
                $idx = array_search($c, $headers, true);
                if ($idx !== false) return $idx;
            }
            return null;
        };
        $orderIdCol      = $findCol(['order_id','orderid','merchant_order_id','merchant_ref','reference']);
        $customerNameCol = $findCol(['customer_name','recipient_name','consignee_name','cx_name']);
        $addressCol      = $findCol(['order_address','recipient_address','customer_address','address']);
        $cityCol         = $findCol(['city_name','recipient_city','customer_city','city']);
        $districtCol     = $findCol(['disctrict_name','district_name','recipient_district','customer_district','district']);
        $phone1Col       = $findCol(['customer_phone_1','recipient_contact_number_1','phone_1','customer_phone']);
        $phone2Col       = $findCol(['customer_phone_2','recipient_contact_number_2','phone_2','customer_alt_phone']);
        $leadSourceCol   = $findCol(['lead_source','source','request_type','channel']);
        $amountCol       = $findCol(['amount','cod_amount','order_amount','total']);
        $deliveryFeeCol  = $findCol(['delivery_fee','delivery_charge','shipping_fee','shipping_charge']);
        $lastScanDateCol = $findCol(['last_scan_date','last_update_time','update_time','updated_at','delivery_date']);
        $pickupDateCol   = $findCol(['pickup_date','dispatch_date','dispatched_date']);
        $orderDateCol    = $findCol(['order_date','created_date','created_at']);

        $this->line("  waybill: {$headers[$waybillCol]} | status: {$headers[$statusCol]}");

        while (($row = fgetcsv($handle)) !== false) {
            $waybillRaw = trim((string) ($row[$waybillCol] ?? ''));
            $statusRaw  = trim((string) ($row[$statusCol]  ?? ''));
            if ($waybillRaw === '' || $statusRaw === '') { continue; }

            $customerNameRaw  = trim((string) ($customerNameCol  !== null ? ($row[$customerNameCol]  ?? '') : ''));
            $addressRaw       = trim((string) ($addressCol       !== null ? ($row[$addressCol]       ?? '') : ''));
            $cityRaw          = trim((string) ($cityCol          !== null ? ($row[$cityCol]          ?? '') : ''));
            $districtRaw      = trim((string) ($districtCol      !== null ? ($row[$districtCol]      ?? '') : ''));
            $phone1Raw        = preg_replace('/\D+/', '', (string) ($phone1Col !== null ? ($row[$phone1Col] ?? '') : '')) ?: '';
            $phone2Raw        = preg_replace('/\D+/', '', (string) ($phone2Col !== null ? ($row[$phone2Col] ?? '') : '')) ?: '';
            $leadSourceRaw    = trim((string) ($leadSourceCol    !== null ? ($row[$leadSourceCol]    ?? '') : ''));
            $amountRaw        = trim((string) ($amountCol        !== null ? ($row[$amountCol]        ?? '') : ''));
            $deliveryFeeRaw   = trim((string) ($deliveryFeeCol   !== null ? ($row[$deliveryFeeCol]   ?? '') : ''));
            $lastScanDateRaw  = trim((string) ($lastScanDateCol  !== null ? ($row[$lastScanDateCol]  ?? '') : ''));
            $pickupDateRaw    = trim((string) ($pickupDateCol    !== null ? ($row[$pickupDateCol]    ?? '') : ''));
            $orderDateRaw     = trim((string) ($orderDateCol     !== null ? ($row[$orderDateCol]     ?? '') : ''));
            $amountParsed     = $amountRaw !== ''      ? (float) preg_replace('/[^0-9.\-]/', '', $amountRaw) : null;
            $deliveryFeeParsed= $deliveryFeeRaw !== '' ? (float) preg_replace('/[^0-9.\-]/', '', $deliveryFeeRaw) : null;
            $scanAt   = $parseDate($lastScanDateRaw);
            $pickupAt = $parseDate($pickupDateRaw);
            $orderAt  = $parseDate($orderDateRaw);
            $eventAt  = $scanAt ?: $pickupAt ?: $orderAt;

            $normalized = $normalize($statusRaw);
            $newStatus  = $statusMap[$normalized] ?? null;
            $newExtended = $extendedStatusMap[$normalized] ?? null;

            if (!$newStatus && !$newExtended) {
                $this->line("  [?] {$waybillRaw} — unknown status '{$statusRaw}'");
                $unknownStatus++;
                continue;
            }

            $orderQuery = \App\Models\Order::query();
            if ($sellerId !== null) { $orderQuery->where('seller_id', $sellerId); }

            $order = (clone $orderQuery)
                ->where(function ($q) use ($waybillRaw) {
                    $q->where('waybill_number', $waybillRaw)
                      ->orWhere('courier_waybill_id', $waybillRaw);
                })->first();

            if (!$order) {
                $waybillObj = \App\Models\Waybill::where('waybill_number', $waybillRaw)->first();
                if ($waybillObj) {
                    $candidate = \App\Models\Order::find($waybillObj->order_id);
                    if ($candidate && ($sellerId === null || (int) $candidate->seller_id === $sellerId)) {
                        $order = $candidate;
                    }
                }
            }

            // IMPORTANT: Do not map by CSV ORDER ID.
            // Fardar ORDER ID is not guaranteed to equal local orders.id and can mis-link waybills.

            if (!$order) {
                if ($createMissing && $sellerId !== null) {
                    if ($dryRun) {
                        $this->line("  [create-dry] {$waybillRaw} — would create missing order under seller {$sellerId} ({$newStatus})");
                        $createdMissing++;
                        continue;
                    }

                    $fallbackName = $customerNameRaw !== '' ? $customerNameRaw : 'Fardar Recipient';
                    $fallbackPhone = $phone1Raw !== '' ? $phone1Raw : '0000000000';
                    $fallbackAddress = $addressRaw !== '' ? $addressRaw : 'Address not provided';
                    $fallbackDistrict = $districtRaw !== '' ? $districtRaw : ($cityRaw !== '' ? $cityRaw : 'Unknown');

                    $orderPayload = [
                        'order_number' => \App\Models\Order::generateOrderNumber(true),
                        'waybill_number' => $waybillRaw,
                        'seller_id' => $sellerId,
                        'customer_name' => $fallbackName,
                        'customer_phone' => $fallbackPhone,
                        'customer_alt_phone' => $phone2Raw !== '' ? $phone2Raw : null,
                        'customer_phone_2' => $phone2Raw !== '' ? $phone2Raw : null,
                        'customer_address' => $fallbackAddress,
                        'customer_city' => $cityRaw,
                        'customer_district' => $fallbackDistrict,
                        'product_name' => 'Imported from Fardar CSV',
                        'product_description' => 'Auto-created from Fardar CSV import',
                        'quantity' => 1,
                        'cod_amount' => $amountParsed !== null ? max($amountParsed, 0) : 0,
                        'delivery_charge' => $deliveryFeeParsed !== null ? max($deliveryFeeParsed, 0) : 0,
                        'return_charges' => 0,
                        'payment_type' => 'cod',
                        'payment_status' => $newStatus === 'delivered' ? 'paid' : 'not_paid',
                        'courier_waybill_id' => $waybillRaw,
                        'courier_name' => 'fardar',
                        'status' => $newStatus,
                    ];

                    if ($syncCx && $leadSourceRaw !== '') {
                        $orderPayload['lead_source'] = $leadSourceRaw;
                    }

                    if ($syncDates && $eventAt) {
                        if (in_array($newStatus, ['dispatched','in_transit','out_for_delivery'], true)) { $orderPayload['dispatched_at'] = $eventAt; }
                        if ($newStatus === 'delivered')  { $orderPayload['delivered_at']  = $eventAt; }
                        if ($newStatus === 'returned')   { $orderPayload['returned_at']   = $eventAt; }
                        if ($newStatus === 'cancelled')  { $orderPayload['cancelled_at']  = $eventAt; }
                    }

                    $order = \App\Models\Order::create($orderPayload);

                    \App\Models\Waybill::updateOrCreate(
                        ['order_id' => $order->id],
                        [
                            'waybill_number' => $waybillRaw,
                            'barcode' => $waybillRaw,
                            'courier_response' => ['source' => 'fardar_csv_import_create_missing'],
                            'generated_at' => now(),
                        ]
                    );

                    \App\Models\OrderStatusLog::create([
                        'order_id'    => $order->id,
                        'from_status' => null,
                        'to_status'   => $newStatus,
                        'note'        => "Auto-created missing order from fardar:apply-status-csv | waybill {$waybillRaw}",
                        'changed_by'  => null,
                        'source'      => 'manual_fix',
                    ]);

                    $createdMissing++;
                    $this->line("  [create] {$waybillRaw} #{$order->order_number} created");
                    continue;
                }

                $this->line("  [404] {$waybillRaw} — no order found");
                $notFound++;
                continue;
            }

            // Skip live same-day orders if --protect-today is set.
            // Protect both newly created orders and anything dispatched today,
            // even if the CSV would otherwise move them forward to a terminal status.
            if ($protectToday) {
                $today = now()->toDateString();
                $createdAtDate = $order->created_at ? \Carbon\Carbon::parse($order->created_at)->toDateString() : null;
                $dispatchedAtDate = $order->dispatched_at ? \Carbon\Carbon::parse($order->dispatched_at)->toDateString() : null;

                if ($createdAtDate === $today || $dispatchedAtDate === $today) {
                    $reason = $dispatchedAtDate === $today ? "today's dispatched/live order" : "today's new/live order";
                    $this->line("  [guard] {$waybillRaw} #{$order->order_number} — {$reason}, skipping.");
                    $skipped++;
                    continue;
                }
            }

            if ($newStatus === null || $order->status === $newStatus) {
                // Status already correct (or extended-only event) — still sync CX/dates if requested
                if (!$dryRun) {
                    $hadMissingWaybill = !$order->waybill_number || !$order->courier_waybill_id;
                    $extraUpdates = [
                        'waybill_number'     => $order->waybill_number     ?: $waybillRaw,
                        'courier_waybill_id' => $order->courier_waybill_id ?: $waybillRaw,
                    ];
                    if ($newExtended !== null) { $extraUpdates['order_status_extended'] = $newExtended; }
                    if ($syncCx) {
                        if ($customerNameRaw !== '') { $extraUpdates['customer_name']    = $customerNameRaw; }
                        if ($addressRaw      !== '') { $extraUpdates['customer_address'] = $addressRaw; }
                        if ($cityRaw         !== '') { $extraUpdates['customer_city']    = $cityRaw; }
                        if ($districtRaw     !== '') { $extraUpdates['customer_district']= $districtRaw; }
                        if ($phone1Raw       !== '') { $extraUpdates['customer_phone']   = $phone1Raw; }
                        if ($phone2Raw       !== '') { $extraUpdates['customer_phone_2'] = $phone2Raw; $extraUpdates['customer_alt_phone'] = $phone2Raw; }
                        if ($leadSourceRaw   !== '') { $extraUpdates['lead_source']      = $leadSourceRaw; }
                        if ($amountParsed    !== null && $amountParsed    > 0)  { $extraUpdates['cod_amount']      = $amountParsed; }
                        if ($deliveryFeeParsed !== null && $deliveryFeeParsed >= 0) { $extraUpdates['delivery_charge'] = $deliveryFeeParsed; }
                    }
                    $effectiveStatus = $newStatus ?: $order->status;
                    if ($syncDates && $eventAt) {
                        if (in_array($effectiveStatus, ['dispatched','in_transit','out_for_delivery'], true)) { $extraUpdates['dispatched_at'] = $eventAt; }
                        if ($effectiveStatus === 'delivered')  { $extraUpdates['delivered_at']  = $eventAt; }
                        if ($effectiveStatus === 'returned')   { $extraUpdates['returned_at']   = $eventAt; }
                        if ($effectiveStatus === 'cancelled')  { $extraUpdates['cancelled_at']  = $eventAt; }
                    }
                    $dirty = false;
                    foreach ($extraUpdates as $k => $v) {
                        if ((string) ($order->{$k} ?? '') !== (string) $v) { $dirty = true; break; }
                    }
                    if ($dirty) {
                        $order->update($extraUpdates);
                        if ($hadMissingWaybill) { $waybillBackfilled++; }
                        if ($syncCx) { $cxUpdated++; }
                    }
                }
                $alreadyCorrect++;
                continue;
            }

            // Block backward moves
            $currentPriority = $statusPriority[$order->status] ?? 0;
            $newPriority     = $statusPriority[$newStatus] ?? 0;
            if ($newPriority < $currentPriority) {
                $this->line("  [skip] {$waybillRaw} #{$order->order_number} — backward {$order->status}→{$newStatus}");
                $skipped++;
                continue;
            }

            $this->line("  [" . ($dryRun ? 'dry' : 'fix') . "] {$waybillRaw} #{$order->order_number}: {$order->status} → {$newStatus}");

            if (!$dryRun) {
                $hadMissingWaybill = !$order->waybill_number || !$order->courier_waybill_id;
                $updates = ['status' => $newStatus];
                if ($newExtended !== null) { $updates['order_status_extended'] = $newExtended; }
                $now = now();
                if (!$order->waybill_number)      { $updates['waybill_number']     = $waybillRaw; }
                if (!$order->courier_waybill_id)  { $updates['courier_waybill_id'] = $waybillRaw; }
                if ($syncCx) {
                    if ($customerNameRaw !== '') { $updates['customer_name']    = $customerNameRaw; }
                    if ($addressRaw      !== '') { $updates['customer_address'] = $addressRaw; }
                    if ($cityRaw         !== '') { $updates['customer_city']    = $cityRaw; }
                    if ($districtRaw     !== '') { $updates['customer_district']= $districtRaw; }
                    if ($phone1Raw       !== '') { $updates['customer_phone']   = $phone1Raw; }
                    if ($phone2Raw       !== '') { $updates['customer_phone_2'] = $phone2Raw; $updates['customer_alt_phone'] = $phone2Raw; }
                    if ($leadSourceRaw   !== '') { $updates['lead_source']      = $leadSourceRaw; }
                    if ($amountParsed    !== null && $amountParsed    > 0)  { $updates['cod_amount']      = $amountParsed; }
                    if ($deliveryFeeParsed !== null && $deliveryFeeParsed >= 0) { $updates['delivery_charge'] = $deliveryFeeParsed; }
                }
                if ($syncDates && $eventAt) {
                    if (in_array($newStatus, ['dispatched','in_transit','out_for_delivery'], true)) { $updates['dispatched_at'] = $eventAt; }
                    if ($newStatus === 'delivered')  { $updates['delivered_at']  = $eventAt; }
                    if ($newStatus === 'returned')   { $updates['returned_at']   = $eventAt; }
                    if ($newStatus === 'cancelled')  { $updates['cancelled_at']  = $eventAt; }
                } else {
                    if ($newStatus === 'dispatched' && !$order->dispatched_at) { $updates['dispatched_at'] = $now; }
                    if ($newStatus === 'delivered'  && !$order->delivered_at)  { $updates['delivered_at']  = $now; }
                    if ($newStatus === 'returned'   && !$order->returned_at)   { $updates['returned_at']   = $now; }
                    if ($newStatus === 'cancelled'  && !$order->cancelled_at)  { $updates['cancelled_at']  = $now; }
                }
                $from = $order->status;
                $order->update($updates);
                if ($hadMissingWaybill) { $waybillBackfilled++; }
                if ($syncCx) { $cxUpdated++; }
                \App\Models\OrderStatusLog::create([
                    'order_id'    => $order->id,
                    'from_status' => $from,
                    'to_status'   => $newStatus,
                    'note'        => "CSV import fix via fardar:apply-status-csv | fardar raw: {$statusRaw}",
                    'changed_by'  => null,
                    'source'      => 'manual_fix',
                ]);
            }
            $updated++;
        }

        fclose($handle);
    } // end foreach $filesToProcess

    $this->line('');
    $mode = $dryRun ? '[DRY-RUN] ' : '';
    $this->info("{$mode}Done.");
    $this->line("  Updated:        {$updated}");
    $this->line("  Already correct:{$alreadyCorrect}");
    $this->line("  Skipped (back): {$skipped}");
    $this->line("  Waybill linked: {$waybillBackfilled}");
    $this->line("  CX synced:      {$cxUpdated}");
    $this->line("  Missing created:{$createdMissing}");
    $this->line("  Not found:      {$notFound}");
    $this->line("  Unknown status: {$unknownStatus}");

    return self::SUCCESS;
})->purpose('Apply Fardar CSV export(s) to update order statuses in bulk. Accepts a single CSV file or a folder of CSV files.');

// Expire overdue free credits daily at midnight
Schedule::call(function () {
    $count = app(CreditService::class)->expireOverdueCredits();
    \Illuminate\Support\Facades\Log::info("Credit expiry: {$count} transactions expired.");
})->dailyAt('00:05')->name('expire-credits')->withoutOverlapping();

// Reconcile Fardar statuses periodically as a fallback when webhooks are missed.
Schedule::call(function () {
    $result = app(FardarStatusSyncService::class)->syncAllActiveSellers(80);
    \Illuminate\Support\Facades\Log::info('Fardar status reconciliation summary', $result['totals'] ?? []);
})->everyFifteenMinutes()->name('fardar-status-reconcile')->withoutOverlapping();

// Retry older unmatched courier webhooks after imports or waybill backfills make them matchable.
Schedule::call(function () {
    $result = app(CourierWebhookReplayService::class)->replay(80);
    \Illuminate\Support\Facades\Log::info('Courier unmatched webhook replay summary', $result);
})->everyFifteenMinutes()->name('courier-unmatched-webhook-replay')->withoutOverlapping();

// Sync Fardar COD finance ledgers (ongoing/pending/complete) for active sellers.
Schedule::call(function () {
    $result = app(FardarFinanceSyncService::class)->syncAllActiveSellers(false);
    \Illuminate\Support\Facades\Log::info('Fardar finance sync summary', $result['totals'] ?? []);
})->everyFifteenMinutes()->name('fardar-finance-sync')->withoutOverlapping();

// ---------------------------------------------------------------------------
// fardar:fix-delivered-at — Query Fardar track_api_v1 timeline for specific
// waybills and correct delivered_at from the real delivery event timestamp.
// Usage: php artisan fardar:fix-delivered-at API3625638,API3625634 --seller_id=1165406
//        php artisan fardar:fix-delivered-at API3625638 --seller_id=1165406 --dry-run
// ---------------------------------------------------------------------------
Artisan::command('fardar:fix-delivered-at {waybills} {--seller_id=1165406} {--dry-run}', function () {
    $waybillArg = (string) $this->argument('waybills');
    $waybills   = array_values(array_filter(array_map('trim', explode(',', $waybillArg))));
    $sellerId   = (int) $this->option('seller_id');
    $dryRun     = (bool) $this->option('dry-run');

    if (empty($waybills)) {
        $this->error('No waybills provided.');
        return self::FAILURE;
    }

    $account = \App\Models\SellerCourierAccount::where('user_id', $sellerId)
        ->where('is_active', true)
        ->first();

    if (!$account) {
        $this->error("No active courier account for seller_id={$sellerId}");
        return self::FAILURE;
    }

    $deliveryKeywords = ['deliver', 'delivered', 'delivery_complete', 'mark as delivered', 'delivered_parcel'];

    foreach ($waybills as $waybill) {
        $order = \App\Models\Order::where(function ($q) use ($waybill) {
            $q->where('waybill_number', $waybill)->orWhere('courier_waybill_id', $waybill);
        })->where('seller_id', $sellerId)->first();

        if (!$order) {
            $this->warn("[{$waybill}] Order not found for seller_id={$sellerId}");
            continue;
        }

        $this->line("[{$waybill}] Order #{$order->id} | current delivered_at=" . ($order->delivered_at ?? '-'));

        // Query multiple endpoint variants; some accounts/servers expose different paths.
        $endpointCandidates = [
            'https://www.fdedomestic.com/api/parcel/track_api_v1.php',
            'https://www.fdedomestic.com/api/track_api_v1.php',
            'https://www.fdedomestic.com/api/parcel/track_api.php',
            'https://www.fdedomestic.com/api/parcel/existing_waybill_api_v1.php',
        ];

        $realTs = null;
        $endpointReports = [];
        foreach ($endpointCandidates as $endpoint) {
            try {
                $response = \Illuminate\Support\Facades\Http::asForm()->timeout(20)->post($endpoint, [
                    'client_id'  => trim((string) $account->client_id),
                    'api_key'    => trim((string) $account->api_key),
                    'waybill_id' => $waybill,
                ]);
                $rawBody = trim((string) $response->body());
                $endpointReports[] = [
                    'endpoint' => $endpoint,
                    'http' => $response->status(),
                    'snippet' => substr($rawBody, 0, 200),
                ];

                // Some invalid endpoints return plain-text "File not found." instead of JSON.
                if ($rawBody === '' || strcasecmp($rawBody, 'File not found.') === 0) {
                    continue;
                }

                $body = $response->json();
                if (!is_array($body)) { continue; }

                // Search recursively through all array keys for timeline/history entries.
                $allEntries = [];
                array_walk_recursive($body, function ($val) use (&$allEntries, $body) {});

                // Try known timeline keys first (history, timeline, events, logs, tracking, parcel_log).
                $timelineKeys = ['history', 'timeline', 'events', 'logs', 'tracking', 'parcel_log',
                                 'tracking_history', 'status_history', 'update_history'];
                $timeline = null;
                foreach ($timelineKeys as $tk) {
                    if (isset($body[$tk]) && is_array($body[$tk])) { $timeline = $body[$tk]; break; }
                    if (isset($body['data'][$tk]) && is_array($body['data'][$tk])) { $timeline = $body['data'][$tk]; break; }
                }

                if ($timeline) {
                    $this->line("  → Found timeline in response (" . count($timeline) . " entries)");
                    // Walk backwards (most recent first) to find delivery event.
                    foreach (array_reverse($timeline) as $entry) {
                        if (!is_array($entry)) { continue; }
                        $entryStatus = strtolower(trim((string) ($entry['status'] ?? $entry['status_name']
                            ?? $entry['event'] ?? $entry['action'] ?? $entry['parcel_status'] ?? '')));
                        $isDelivery  = false;
                        foreach ($deliveryKeywords as $kw) {
                            if (str_contains($entryStatus, $kw)) { $isDelivery = true; break; }
                        }
                        if (!$isDelivery) { continue; }

                        // Extract timestamp — check common date keys.
                        $tsRaw = $entry['date'] ?? $entry['time'] ?? $entry['created_at']
                            ?? $entry['updated_at'] ?? $entry['event_time'] ?? $entry['timestamp'] ?? null;
                        if (!$tsRaw) { continue; }
                        try {
                            $parsed = \Illuminate\Support\Carbon::parse((string) $tsRaw);
                            if ($parsed->year < 2020) { continue; }
                            if ($realTs === null || $parsed->gt($realTs)) { $realTs = $parsed; }
                        } catch (\Throwable $e) { continue; }
                    }
                    if ($realTs) { break; } // Found via timeline — no need for second endpoint.
                }

                // If no timeline, try flat last_update_time / update_time keys.
                if (!$realTs) {
                    $flatKeys = ['last_update_time','update_time','delivery_time','delivered_at',
                                 'delivered_time','event_time','status_updated_at'];
                    foreach ($flatKeys as $fk) {
                        $v = $body[$fk] ?? $body['data'][$fk] ?? null;
                        if (!$v) { continue; }
                        try {
                            $parsed = \Illuminate\Support\Carbon::parse((string) $v);
                            if ($parsed->year >= 2020) { $realTs = $parsed; break; }
                        } catch (\Throwable $e) { continue; }
                    }
                }
            } catch (\Throwable $e) {
                $this->warn("  → Error querying {$endpoint}: " . $e->getMessage());
            }
        }

        if (!$realTs) {
            $this->warn("[{$waybill}] Could not find real delivery timestamp from Fardar.");
            $this->line('  Endpoint probe results:');
            foreach ($endpointReports as $report) {
                $this->line("    [HTTP {$report['http']}] {$report['endpoint']}");
                $this->line("      body: {$report['snippet']}");
            }
            continue;
        }

        $this->line("[{$waybill}] Real delivery timestamp from Fardar: {$realTs}");

        $storedAt = $order->delivered_at ? \Illuminate\Support\Carbon::parse($order->delivered_at) : null;
        if ($storedAt && $storedAt->eq($realTs)) {
            $this->line("[{$waybill}] Already correct — no update needed.");
            continue;
        }

        if ($dryRun) {
            $this->line("[{$waybill}] [DRY-RUN] Would set delivered_at: " . ($storedAt ?? '-') . " → {$realTs}");
            continue;
        }

        $order->status       = 'delivered';
        $order->delivered_at = $realTs;
        $order->returned_at  = null;
        $order->save();

        \App\Models\OrderStatusLog::create([
            'order_id'   => $order->id,
            'from_status'=> $order->getOriginal('status') ?? $order->status,
            'to_status'  => 'delivered',
            'note'       => "delivered_at corrected from Fardar track API timeline | was: " . ($storedAt ?? '-') . " | now: {$realTs}",
            'changed_by' => null,
            'source'     => 'fardar_timeline_fix',
        ]);

        $this->info("[{$waybill}] UPDATED #{$order->id}: delivered_at set to {$realTs}");
    }

    return self::SUCCESS;
})->purpose('Fix incorrect delivered_at by pulling real delivery timestamp from Fardar track API timeline');

// ---------------------------------------------------------------------------
// fardar:recover-missing-waybills — For Captain transit orders that were
// dispatched to Fardar but never had a waybill_number stored locally.
// Re-submits each order to new_api_v1; Fardar returns status=201 + waybillID.
//
// Usage:
//   php artisan fardar:recover-missing-waybills --dry-run --limit=20
//   php artisan fardar:recover-missing-waybills --limit=100
//   php artisan fardar:recover-missing-waybills --allow-create --created-after=2026-04-01
//   php artisan fardar:recover-missing-waybills          (all, no limit)
// ---------------------------------------------------------------------------
Artisan::command('fardar:recover-missing-waybills {--seller_id=1165406} {--dry-run} {--limit=0} {--delay=500} {--allow-create} {--created-after=} {--created-before=}', function () {
    $sellerId = (int) $this->option('seller_id');
    $dryRun   = (bool) $this->option('dry-run');
    $limit    = (int) $this->option('limit');
    $delayMs  = max(0, (int) $this->option('delay')); // ms between API calls
    $allowCreate   = (bool) $this->option('allow-create');
    $createdAfter  = $this->option('created-after')  ? trim((string) $this->option('created-after'))  : null;
    $createdBefore = $this->option('created-before') ? trim((string) $this->option('created-before')) : null;

    $account = \App\Models\SellerCourierAccount::where('user_id', $sellerId)
        ->where('is_active', true)
        ->first();

    if (!$account) {
        $this->error("No active courier account found for seller_id={$sellerId}");
        return self::FAILURE;
    }

    $this->line("Seller   : {$sellerId}");
    $this->line("Client ID: {$account->client_id}");
    $this->line("Dry run  : " . ($dryRun ? 'YES' : 'NO'));
    $this->line("Allow status=200 create: " . ($allowCreate ? 'YES' : 'NO (safe mode)'));
    if ($createdAfter)  { $this->line("Filter: created_at >= {$createdAfter}"); }
    if ($createdBefore) { $this->line("Filter: created_at <  {$createdBefore}"); }

    // Fetch orders that are in active-delivery statuses but have no waybill linked.
    $query = \App\Models\Order::where('seller_id', $sellerId)
        ->whereIn('status', ['dispatched', 'in_transit', 'out_for_delivery'])
        ->where(function ($q) {
            $q->whereNull('waybill_number')->orWhere('waybill_number', '');
        });
    if ($createdAfter)  { $query->where('created_at', '>=', $createdAfter); }
    if ($createdBefore) { $query->where('created_at', '<',  $createdBefore); }
    $query->orderBy('id');

    $total = $query->clone()->count();
    $this->line("Orders with missing waybill: {$total}");

    if ($limit > 0) {
        $query->limit($limit);
        $this->line("Processing (limited to): {$limit}");
    } else {
        $this->line("Processing: all {$total}");
    }

    $orders = $query->get();

    $recovered  = 0;
    $alreadyHas = 0;
    $noWaybill  = 0;
    $apiErrors  = 0;
    $skipped    = 0;
    $skippedCreates = 0;
    $createdCount = 0;
    $existingCount = 0;

    foreach ($orders as $order) {
        // Double-check in loop (race condition guard).
        if (!empty($order->waybill_number)) {
            $alreadyHas++;
            continue;
        }

        // Build payload matching CourierService::dispatchToFardar().
        $payload = [
            'client_id'          => trim((string) $account->client_id),
            'api_key'            => trim((string) $account->api_key),
            'order_id'           => $order->order_number,
            'parcel_weight'      => (string) max((float) ($order->weight ?? 1), 1),
            'parcel_description' => $order->product_description ?: ($order->product_name ?? ''),
            'recipient_name'     => $order->customer_name ?? '',
            'recipient_contact_1'=> $order->customer_phone ?? '',
            'recipient_contact_2'=> $order->customer_alt_phone ?? '',
            'recipient_address'  => $order->customer_address ?? '',
            'recipient_city'     => $order->customer_city ?? '',
            'amount'             => (string) (int) round((float) ($order->cod_amount ?? 0)),
            'exchange'           => ($order->order_status_extended === 'exchange') ? '1' : '0',
        ];

        if ($dryRun) {
            $this->line("[dry] #{$order->id} {$order->order_number} | status={$order->status} | payload order_id={$payload['order_id']}");
            $skipped++;
            continue;
        }

        try {
            $response = \Illuminate\Support\Facades\Http::asForm()->timeout(20)->post(
                'https://www.fdedomestic.com/api/parcel/new_api_v1.php',
                $payload
            );

            $body = $response->json();

            if (!is_array($body)) {
                $this->warn("  [#{$order->id} {$order->order_number}] Non-JSON response: " . $response->body());
                $apiErrors++;
                continue;
            }

            $responseStatus = (int) ($body['status'] ?? 0);

            // Fardar returns status=200 (new) or status=201 (already exists in their system).
            // Both include the waybill ID - extract it from whichever field they use.
            $waybillId = null;
            foreach (['waybillID', 'waybill_no', 'waybill_number', 'waybill_id', 'barcode', 'tracking_no', 'awb'] as $field) {
                $candidate = $body[$field] ?? null;
                if (is_string($candidate) && trim($candidate) !== '' && preg_match('/\d/', $candidate)) {
                    $waybillId = trim($candidate);
                    break;
                }
            }

            // If not found at top level, check inside a 'data' key.
            if (!$waybillId && isset($body['data']) && is_array($body['data'])) {
                foreach (['waybillID', 'waybill_no', 'waybill_number', 'waybill_id', 'barcode', 'tracking_no', 'awb'] as $field) {
                    $candidate = $body['data'][$field] ?? null;
                    if (is_string($candidate) && trim($candidate) !== '' && preg_match('/\d/', $candidate)) {
                        $waybillId = trim($candidate);
                        break;
                    }
                }
            }

            if (!$waybillId) {
                if (!in_array($responseStatus, [200, 201], true)) {
                    $this->warn("  [#{$order->id} {$order->order_number}] Fardar error status={$responseStatus} msg=" . ($body['message'] ?? $body['error'] ?? json_encode($body)));
                    $apiErrors++;
                } else {
                    $this->warn("  [#{$order->id} {$order->order_number}] status={$responseStatus} but no waybill field. Raw: " . json_encode($body));
                    $noWaybill++;
                }
                continue;
            }

            if ($responseStatus === 200 && !$allowCreate) {
                $this->warn("  [#{$order->id} {$order->order_number}] status=200 (new parcel create) blocked in safe mode. waybill={$waybillId}");
                $skipped++;
                $skippedCreates++;
                continue;
            }

            // Check if another order already has this waybill (conflict guard).
            $conflict = \App\Models\Order::where('id', '!=', $order->id)
                ->where(function ($q) use ($waybillId) {
                    $q->where('waybill_number', $waybillId)->orWhere('courier_waybill_id', $waybillId);
                })->first();

            if ($conflict) {
                $this->warn("  [#{$order->id} {$order->order_number}] Waybill {$waybillId} already linked to order #{$conflict->id} ({$conflict->order_number}). Skipping.");
                $skipped++;
                continue;
            }

            $order->waybill_number    = $waybillId;
            $order->courier_waybill_id= $waybillId;
            $order->save();

            if ($responseStatus === 200) { $createdCount++; }
            if ($responseStatus === 201) { $existingCount++; }

            \App\Models\OrderStatusLog::create([
                'order_id'    => $order->id,
                'from_status' => $order->status,
                'to_status'   => $order->status,
                'note'        => "Waybill recovered via fardar:recover-missing-waybills | Fardar status={$responseStatus} | waybill={$waybillId}",
                'changed_by'  => null,
                'source'      => 'fardar_waybill_recovery',
            ]);

            $this->info("  [#{$order->id} {$order->order_number}] Recovered waybill: {$waybillId} (Fardar status={$responseStatus})");
            $recovered++;

        } catch (\Throwable $e) {
            $this->error("  [#{$order->id} {$order->order_number}] Exception: " . $e->getMessage());
            $apiErrors++;
        }

        if ($delayMs > 0) {
            usleep($delayMs * 1000);
        }
    }

    $this->line('');
    $this->info("Done. recovered={$recovered} | existing_201={$existingCount} | created_200={$createdCount} | skipped={$skipped} | blocked_creates={$skippedCreates} | no_waybill_in_response={$noWaybill} | api_errors={$apiErrors} | already_had_waybill={$alreadyHas}");

    return self::SUCCESS;
})->purpose('Recover missing waybill_number for Captain transit orders by re-submitting to Fardar new_api_v1');

// ---------------------------------------------------------------------------
// fardar:set-waybill-dates - Manually correct order date fields for a waybill.
// Useful when local displayed date is wrong and you have verified timestamps
// from Fardar timeline UI.
//
// Usage:
//   php artisan fardar:set-waybill-dates API3651426 --seller_id=1165406 --delivered_at="2026-05-05 14:52:35" --status=delivered
//   php artisan fardar:set-waybill-dates API3651426 --seller_id=1165406 --dispatched_at="2026-05-05 09:59:04"
//   php artisan fardar:set-waybill-dates API3651426 --seller_id=1165406 --delivered_at="2026-05-05 14:52:35" --dry-run
// ---------------------------------------------------------------------------
Artisan::command('fardar:set-waybill-dates {waybill} {--seller_id=1165406} {--status=} {--dispatched_at=} {--delivered_at=} {--returned_at=} {--dry-run}', function () {
    $waybill  = trim((string) $this->argument('waybill'));
    $sellerId = (int) $this->option('seller_id');
    $dryRun   = (bool) $this->option('dry-run');
    $status   = trim((string) ($this->option('status') ?? ''));

    $parseTs = function (?string $raw): ?\Illuminate\Support\Carbon {
        $raw = trim((string) $raw);
        if ($raw === '') { return null; }
        try {
            $ts = \Illuminate\Support\Carbon::parse($raw);
            if ($ts->year < 2020 || $ts->year > 2100) {
                return null;
            }
            return $ts;
        } catch (\Throwable $e) {
            return null;
        }
    };

    $dispatchedAt = $parseTs($this->option('dispatched_at'));
    $deliveredAt  = $parseTs($this->option('delivered_at'));
    $returnedAt   = $parseTs($this->option('returned_at'));

    if (!$dispatchedAt && !$deliveredAt && !$returnedAt && $status === '') {
        $this->error('Nothing to update. Provide at least one of --dispatched_at, --delivered_at, --returned_at, or --status.');
        return self::FAILURE;
    }

    if ($this->option('dispatched_at') && !$dispatchedAt) {
        $this->error('Invalid --dispatched_at value. Use a parseable date like "2026-05-05 09:59:04".');
        return self::FAILURE;
    }
    if ($this->option('delivered_at') && !$deliveredAt) {
        $this->error('Invalid --delivered_at value. Use a parseable date like "2026-05-05 14:52:35".');
        return self::FAILURE;
    }
    if ($this->option('returned_at') && !$returnedAt) {
        $this->error('Invalid --returned_at value. Use a parseable date like "2026-05-05 11:00:00".');
        return self::FAILURE;
    }

    $validStatuses = ['pending','processing','dispatched','in_transit','out_for_delivery','delivered','returned','cancelled'];
    if ($status !== '' && !in_array($status, $validStatuses, true)) {
        $this->error('Invalid --status. Allowed: ' . implode(', ', $validStatuses));
        return self::FAILURE;
    }

    $order = \App\Models\Order::where('seller_id', $sellerId)
        ->where(function ($q) use ($waybill) {
            $q->where('waybill_number', $waybill)->orWhere('courier_waybill_id', $waybill);
        })->first();

    if (!$order) {
        $this->error("Order not found for seller_id={$sellerId} with waybill {$waybill}");
        return self::FAILURE;
    }

    $fromStatus = $order->status;
    $updates = [];
    if ($status !== '' && $status !== $order->status) {
        $updates['status'] = $status;
    }
    if ($dispatchedAt) { $updates['dispatched_at'] = $dispatchedAt; }
    if ($deliveredAt)  { $updates['delivered_at']  = $deliveredAt; }
    if ($returnedAt)   { $updates['returned_at']   = $returnedAt; }

    // Keep terminal timestamps mutually consistent if user sets status.
    $effectiveStatus = $updates['status'] ?? $order->status;
    if ($effectiveStatus === 'delivered') {
        if (!array_key_exists('delivered_at', $updates) && !$order->delivered_at) {
            $updates['delivered_at'] = now();
        }
        $updates['returned_at'] = null;
    }
    if ($effectiveStatus === 'returned') {
        if (!array_key_exists('returned_at', $updates) && !$order->returned_at) {
            $updates['returned_at'] = now();
        }
    }

    if (empty($updates)) {
        $this->line('No actual changes detected.');
        return self::SUCCESS;
    }

    $this->line("Waybill : {$waybill}");
    $this->line("Order   : #{$order->id} {$order->order_number}");
    $this->line("Status  : {$order->status}" . (isset($updates['status']) ? " -> {$updates['status']}" : ' (no change)'));
    $this->line('Current : dispatched_at=' . ($order->dispatched_at ?? '-') . ' | delivered_at=' . ($order->delivered_at ?? '-') . ' | returned_at=' . ($order->returned_at ?? '-'));
    $preview = [
        'dispatched_at' => $updates['dispatched_at'] ?? $order->dispatched_at,
        'delivered_at'  => $updates['delivered_at'] ?? $order->delivered_at,
        'returned_at'   => $updates['returned_at'] ?? $order->returned_at,
    ];
    $this->line('Target  : dispatched_at=' . ($preview['dispatched_at'] ?? '-') . ' | delivered_at=' . ($preview['delivered_at'] ?? '-') . ' | returned_at=' . ($preview['returned_at'] ?? '-'));

    if ($dryRun) {
        $this->warn('[DRY-RUN] No changes written.');
        return self::SUCCESS;
    }

    $order->update($updates);

    \App\Models\OrderStatusLog::create([
        'order_id'   => $order->id,
        'from_status'=> $fromStatus,
        'to_status'  => $updates['status'] ?? $fromStatus,
        'note'       => 'Manual date correction via fardar:set-waybill-dates | updates=' . json_encode($updates),
        'changed_by' => null,
        'source'     => 'fardar_manual_date_fix',
    ]);

    $this->info('Updated successfully.');
    return self::SUCCESS;
})->purpose('Manually correct dispatched_at/delivered_at/returned_at (and optional status) for a waybill');

// ---------------------------------------------------------------------------
// fardar:rollback-recovered-creates - Revert waybill assignments created by
// fardar:recover-missing-waybills when Fardar responded with status=200.
//
// This command only targets rows recorded in order_status_logs with:
//   source = fardar_waybill_recovery
//   note contains: Fardar status=200
//
// Usage:
//   php artisan fardar:rollback-recovered-creates --seller_id=1165406 --dry-run
//   php artisan fardar:rollback-recovered-creates --seller_id=1165406 --limit=20 --dry-run
//   php artisan fardar:rollback-recovered-creates --seller_id=1165406 --from="2026-05-05 17:00:00" --to="2026-05-05 23:59:59" --dry-run
//   php artisan fardar:rollback-recovered-creates --seller_id=1165406
// ---------------------------------------------------------------------------
Artisan::command('fardar:rollback-recovered-creates {--seller_id=1165406} {--limit=0} {--dry-run} {--from=} {--to=}', function () {
    $sellerId = (int) $this->option('seller_id');
    $limit    = max(0, (int) $this->option('limit'));
    $dryRun   = (bool) $this->option('dry-run');
    $fromRaw  = trim((string) ($this->option('from') ?? ''));
    $toRaw    = trim((string) ($this->option('to') ?? ''));

    $fromTs = null;
    $toTs = null;
    if ($fromRaw !== '') {
        try {
            $fromTs = \Illuminate\Support\Carbon::parse($fromRaw);
        } catch (\Throwable $e) {
            $this->error('Invalid --from datetime. Example: --from="2026-05-05 17:00:00"');
            return self::FAILURE;
        }
    }
    if ($toRaw !== '') {
        try {
            $toTs = \Illuminate\Support\Carbon::parse($toRaw);
        } catch (\Throwable $e) {
            $this->error('Invalid --to datetime. Example: --to="2026-05-05 23:59:59"');
            return self::FAILURE;
        }
    }
    if ($fromTs && $toTs && $toTs->lt($fromTs)) {
        $this->error('--to must be greater than or equal to --from.');
        return self::FAILURE;
    }

    $baseQuery = \Illuminate\Support\Facades\DB::table('order_status_logs as l')
        ->join('orders as o', 'o.id', '=', 'l.order_id')
        ->where('o.seller_id', $sellerId)
        ->where('l.source', 'fardar_waybill_recovery')
        ->where('l.note', 'like', '%Fardar status=200%')
        ->orderBy('l.id', 'asc')
        ->select([
            'l.id as log_id',
            'l.created_at as log_at',
            'o.id as order_id',
            'o.order_number',
            'o.status',
            'o.waybill_number',
            'o.courier_waybill_id',
        ]);

    if ($fromTs) {
        $baseQuery->where('l.created_at', '>=', $fromTs);
    }
    if ($toTs) {
        $baseQuery->where('l.created_at', '<=', $toTs);
    }

    $total = (clone $baseQuery)->count();
    if ($total === 0) {
        $this->info("No status=200 recovery logs found for seller_id={$sellerId}. Nothing to rollback.");
        return self::SUCCESS;
    }

    if ($limit > 0) {
        $baseQuery->limit($limit);
    }

    $rows = $baseQuery->get();

    $this->line("Seller: {$sellerId}");
    $this->line('Mode: ' . ($dryRun ? 'DRY-RUN' : 'LIVE'));
    if ($fromTs) { $this->line('From: ' . $fromTs->toDateTimeString()); }
    if ($toTs)   { $this->line('To  : ' . $toTs->toDateTimeString()); }
    $this->line("Matched logs total: {$total}");
    $this->line('Rows in this run: ' . $rows->count());

    $rolledBack = 0;
    $skipped    = 0;

    foreach ($rows as $row) {
        $order = \App\Models\Order::find($row->order_id);
        if (!$order) {
            $this->warn("  [skip] log#{$row->log_id} order#{$row->order_id} missing order row");
            $skipped++;
            continue;
        }

        // Safety: only clear waybills if current values still match the status=200 pattern.
        $wb = trim((string) ($order->waybill_number ?? ''));
        $cwb = trim((string) ($order->courier_waybill_id ?? ''));
        $isApiPattern = static fn (string $v): bool => $v !== '' && preg_match('/^API\d+$/', $v) === 1;

        if (!$isApiPattern($wb) && !$isApiPattern($cwb)) {
            $this->warn("  [skip] #{$order->id} {$order->order_number} does not currently have API* waybill values; left unchanged");
            $skipped++;
            continue;
        }

        $this->line("  [" . ($dryRun ? 'dry' : 'roll') . "] #{$order->id} {$order->order_number} waybill={$wb} courier_waybill_id={$cwb}");

        if ($dryRun) {
            continue;
        }

        $order->update([
            'waybill_number' => null,
            'courier_waybill_id' => null,
        ]);

        \App\Models\OrderStatusLog::create([
            'order_id'   => $order->id,
            'from_status'=> $order->status,
            'to_status'  => $order->status,
            'note'       => "Rollback status=200 waybill create via fardar:rollback-recovered-creates | cleared waybill={$wb}",
            'changed_by' => null,
            'source'     => 'fardar_waybill_rollback',
        ]);

        $rolledBack++;
    }

    $this->line('');
    $this->info("Done. rolled_back={$rolledBack} | skipped={$skipped} | dry_run=" . ($dryRun ? 'yes' : 'no'));

    return self::SUCCESS;
})->purpose('Rollback waybill assignments created via fardar:recover-missing-waybills status=200 responses');

// ---------------------------------------------------------------------------
// fardar:export-status200-waybills - Export waybills created by
// fardar:recover-missing-waybills where Fardar returned status=200.
//
// Use this file to remove accidental parcels from Fardar dashboard/support.
//
// Usage:
//   php artisan fardar:export-status200-waybills --seller_id=1165406 --from="2026-05-05 18:00:00" --to="2026-05-05 23:44:59"
//   php artisan fardar:export-status200-waybills --seller_id=1165406 --from="2026-05-05 18:00:00" --to="2026-05-05 23:44:59" --output="storage/app/farder-status200-waybills.csv"
// ---------------------------------------------------------------------------
Artisan::command('fardar:export-status200-waybills {--seller_id=1165406} {--from=} {--to=} {--output=}', function () {
    $sellerId = (int) $this->option('seller_id');
    $fromRaw  = trim((string) ($this->option('from') ?? ''));
    $toRaw    = trim((string) ($this->option('to') ?? ''));
    $output   = trim((string) ($this->option('output') ?? ''));

    $fromTs = null;
    $toTs = null;

    if ($fromRaw !== '') {
        try {
            $fromTs = \Illuminate\Support\Carbon::parse($fromRaw);
        } catch (\Throwable $e) {
            $this->error('Invalid --from datetime. Example: --from="2026-05-05 18:00:00"');
            return self::FAILURE;
        }
    }

    if ($toRaw !== '') {
        try {
            $toTs = \Illuminate\Support\Carbon::parse($toRaw);
        } catch (\Throwable $e) {
            $this->error('Invalid --to datetime. Example: --to="2026-05-05 23:44:59"');
            return self::FAILURE;
        }
    }

    if ($fromTs && $toTs && $toTs->lt($fromTs)) {
        $this->error('--to must be greater than or equal to --from.');
        return self::FAILURE;
    }

    if ($output === '') {
        $suffix = now()->format('Ymd_His');
        $output = storage_path("app/farder_status200_waybills_{$sellerId}_{$suffix}.csv");
    }

    $query = \Illuminate\Support\Facades\DB::table('order_status_logs as l')
        ->join('orders as o', 'o.id', '=', 'l.order_id')
        ->where('o.seller_id', $sellerId)
        ->where('l.source', 'fardar_waybill_recovery')
        ->where('l.note', 'like', '%Fardar status=200%')
        ->orderBy('l.id', 'asc')
        ->select([
            'l.id as log_id',
            'l.created_at as log_at',
            'o.id as order_id',
            'o.order_number',
            'l.note',
        ]);

    if ($fromTs) {
        $query->where('l.created_at', '>=', $fromTs);
    }
    if ($toTs) {
        $query->where('l.created_at', '<=', $toTs);
    }

    $rows = $query->get();

    if ($rows->isEmpty()) {
        $this->warn('No status=200 rows found for the requested window.');
        return self::SUCCESS;
    }

    $dir = dirname($output);
    if (!is_dir($dir)) {
        @mkdir($dir, 0775, true);
    }

    $fp = fopen($output, 'w');
    if (!$fp) {
        $this->error('Unable to open output file: ' . $output);
        return self::FAILURE;
    }

    fputcsv($fp, ['log_id', 'log_at', 'order_id', 'order_number', 'waybill']);

    $written = 0;
    foreach ($rows as $row) {
        $waybill = null;
        if (preg_match('/waybill=([A-Za-z0-9\-]+)/', (string) $row->note, $m)) {
            $waybill = trim((string) $m[1]);
        }

        if (!$waybill) {
            continue;
        }

        fputcsv($fp, [
            $row->log_id,
            $row->log_at,
            $row->order_id,
            $row->order_number,
            $waybill,
        ]);
        $written++;
    }

    fclose($fp);

    $this->info("Export complete. rows={$written}");
    $this->line('File: ' . $output);

    return self::SUCCESS;
})->purpose('Export status=200 created waybills for Farder-side bulk deletion');

// ---------------------------------------------------------------------------
// fardar:bulk-close-stale - Mark old no-waybill transit orders as returned.
// Use for orders that were dispatched months ago with no waybill ever recorded;
// they are almost certainly already resolved in the real world.
//
// Usage:
//   php artisan fardar:bulk-close-stale --seller_id=1165406 --before=2026-04-01 --dry-run
//   php artisan fardar:bulk-close-stale --seller_id=1165406 --before=2026-04-01
//   php artisan fardar:bulk-close-stale --seller_id=1165406 --before=2026-02-01 --status=cancelled
// ---------------------------------------------------------------------------
Artisan::command('fardar:bulk-close-stale {--seller_id=1165406} {--before=} {--status=returned} {--dry-run} {--limit=0}', function () {
    $sellerId  = (int) $this->option('seller_id');
    $before    = trim((string) ($this->option('before') ?? ''));
    $newStatus = trim((string) ($this->option('status') ?? 'returned'));
    $dryRun    = (bool) $this->option('dry-run');
    $limit     = max(0, (int) $this->option('limit'));

    if ($before === '') {
        $this->error('--before is required. Example: --before=2026-04-01');
        return self::FAILURE;
    }
    try {
        $beforeTs = \Illuminate\Support\Carbon::parse($before);
    } catch (\Throwable $e) {
        $this->error('Invalid --before date: ' . $before);
        return self::FAILURE;
    }

    $allowed = ['returned', 'cancelled'];
    if (!in_array($newStatus, $allowed, true)) {
        $this->error('--status must be one of: ' . implode(', ', $allowed));
        return self::FAILURE;
    }

    $query = \App\Models\Order::where('seller_id', $sellerId)
        ->whereIn('status', ['dispatched', 'in_transit', 'out_for_delivery'])
        ->where(function ($q) { $q->whereNull('waybill_number')->orWhere('waybill_number', ''); })
        ->where('created_at', '<', $beforeTs)
        ->orderBy('id');

    $total = (clone $query)->count();

    $this->line("Seller  : {$sellerId}");
    $this->line("Before  : {$beforeTs->toDateString()}");
    $this->line("Action  : status -> {$newStatus}");
    $this->line("Mode    : " . ($dryRun ? 'DRY-RUN' : 'LIVE'));
    $this->line("Matched : {$total} orders");

    if ($limit > 0) {
        $query->limit($limit);
        $this->line("Limit   : {$limit}");
    }

    $orders = $query->get();

    $closed  = 0;
    $skipped = 0;

    foreach ($orders as $order) {
        if ($dryRun) {
            $this->line("  [dry] #{$order->id} {$order->order_number} | {$order->status} | created={$order->created_at} | cod={$order->cod_amount}");
            continue;
        }

        $from = $order->status;
        $updates = [
            'status'     => $newStatus,
            'returned_at'=> $newStatus === 'returned' ? now() : null,
        ];
        if ($newStatus === 'cancelled') {
            unset($updates['returned_at']);
            $updates['cancelled_at'] = now();
        }

        $order->update($updates);

        \App\Models\OrderStatusLog::create([
            'order_id'   => $order->id,
            'from_status'=> $from,
            'to_status'  => $newStatus,
            'note'       => "Bulk-closed stale no-waybill order via fardar:bulk-close-stale | before={$before}",
            'changed_by' => null,
            'source'     => 'fardar_bulk_close_stale',
        ]);

        $this->line("  [close] #{$order->id} {$order->order_number} | {$from} -> {$newStatus}");
        $closed++;
    }

    $this->line('');
    $mode = $dryRun ? '[DRY-RUN] ' : '';
    $this->info("{$mode}Done. closed={$closed} | skipped={$skipped}");

    return self::SUCCESS;
})->purpose('Bulk-close stale no-waybill transit orders as returned/cancelled by created_at cutoff date');

// ---------------------------------------------------------------------------
// fardar:mirror-backfill - Backfill orders.courier_raw_status_* fields so
// the Farder Mirror page can show existing data immediately.
//
// Data sources (in order):
//  1) courier_webhook_events.raw_status (latest per order)
//  2) order_status_logs notes (fardar raw: ...)
//  3) optional local status fallback (--fallback-local)
//
// Usage:
//   php artisan fardar:mirror-backfill --seller_id=1165406 --from=2026-04-27 --to=2026-05-06 --dry-run
//   php artisan fardar:mirror-backfill --seller_id=1165406 --from=2026-04-27 --to=2026-05-06 --fallback-local
// ---------------------------------------------------------------------------
Artisan::command('fardar:mirror-backfill {--seller_id=1165406} {--from=} {--to=} {--limit=0} {--dry-run} {--fallback-local}', function () {
    $sellerId = (int) $this->option('seller_id');
    $fromRaw = trim((string) ($this->option('from') ?? ''));
    $toRaw = trim((string) ($this->option('to') ?? ''));
    $limit = max(0, (int) $this->option('limit'));
    $dryRun = (bool) $this->option('dry-run');
    $fallbackLocal = (bool) $this->option('fallback-local');

    $fromTs = null;
    $toTs = null;
    if ($fromRaw !== '') {
        try { $fromTs = Carbon::parse($fromRaw)->startOfDay(); } catch (\Throwable $e) {
            $this->error('Invalid --from date. Example: --from=2026-04-27');
            return self::FAILURE;
        }
    }
    if ($toRaw !== '') {
        try { $toTs = Carbon::parse($toRaw)->endOfDay(); } catch (\Throwable $e) {
            $this->error('Invalid --to date. Example: --to=2026-05-06');
            return self::FAILURE;
        }
    }
    if ($fromTs && $toTs && $toTs->lt($fromTs)) {
        $this->error('--to must be greater than or equal to --from.');
        return self::FAILURE;
    }

    $normalizeBucket = static function (?string $raw): ?string {
        $v = trim((string) $raw);
        if ($v === '') {
            return null;
        }
        $normalized = strtolower(trim((string) preg_replace('/[^a-z0-9]+/i', '_', $v), '_'));
        return $normalized !== '' ? $normalized : null;
    };

    $extractRawFromLogNote = static function (?string $note): ?string {
        $text = (string) ($note ?? '');
        if ($text === '') {
            return null;
        }

        if (preg_match('/fardar raw:\s*([^|]+)/i', $text, $m)) {
            return trim((string) $m[1]);
        }
        if (preg_match('/Ignored webhook status:\s*([^|]+)/i', $text, $m)) {
            return trim((string) $m[1]);
        }
        if (preg_match('/Webhook status unchanged[^:]*:\s*([^|]+)/i', $text, $m)) {
            return trim((string) $m[1]);
        }

        return null;
    };

    $query = Order::query()->where('seller_id', $sellerId);
    if ($fromTs) {
        $query->whereRaw('COALESCE(delivered_at, returned_at, dispatched_at, created_at) >= ?', [$fromTs->toDateTimeString()]);
    }
    if ($toTs) {
        $query->whereRaw('COALESCE(delivered_at, returned_at, dispatched_at, created_at) <= ?', [$toTs->toDateTimeString()]);
    }
    if ($limit > 0) {
        $query->limit($limit);
    }

    $orders = $query->orderBy('id')->get(['id', 'status', 'created_at', 'updated_at', 'dispatched_at', 'delivered_at', 'returned_at', 'courier_raw_status', 'courier_raw_status_bucket', 'courier_raw_status_at']);

    if ($orders->isEmpty()) {
        $this->warn('No orders matched the requested scope.');
        return self::SUCCESS;
    }

    $this->line("Seller: {$sellerId}");
    if ($fromTs) { $this->line('From: ' . $fromTs->toDateTimeString()); }
    if ($toTs) { $this->line('To  : ' . $toTs->toDateTimeString()); }
    $this->line('Orders scanned: ' . $orders->count());
    $this->line('Mode: ' . ($dryRun ? 'DRY-RUN' : 'LIVE'));
    $this->line('Fallback local status: ' . ($fallbackLocal ? 'enabled' : 'disabled'));

    $updated = 0;
    $skipped = 0;

    foreach ($orders as $order) {
        $rawStatus = null;
        $rawAt = null;

        $latestEvent = \Illuminate\Support\Facades\DB::table('courier_webhook_events')
            ->where('order_id', $order->id)
            ->whereNotNull('raw_status')
            ->orderByDesc('id')
            ->first(['raw_status', 'received_at', 'created_at']);

        if ($latestEvent && trim((string) $latestEvent->raw_status) !== '') {
            $rawStatus = trim((string) $latestEvent->raw_status);
            $rawAt = $latestEvent->received_at ?: $latestEvent->created_at;
        }

        if (!$rawStatus) {
            $latestLog = \Illuminate\Support\Facades\DB::table('order_status_logs')
                ->where('order_id', $order->id)
                ->whereIn('source', ['courier_webhook', 'courier_poll', 'fardar_waybill_recovery'])
                ->orderByDesc('id')
                ->first(['note', 'created_at']);

            if ($latestLog) {
                $rawFromNote = $extractRawFromLogNote((string) $latestLog->note);
                if ($rawFromNote) {
                    $rawStatus = $rawFromNote;
                    $rawAt = $latestLog->created_at;
                }
            }
        }

        if (!$rawStatus && $fallbackLocal) {
            $rawStatus = (string) $order->status;
            $rawAt = $order->delivered_at ?: $order->returned_at ?: $order->dispatched_at ?: $order->updated_at ?: $order->created_at;
        }

        $bucket = $normalizeBucket($rawStatus);
        if (!$bucket) {
            $skipped++;
            continue;
        }

        if (
            (string) ($order->courier_raw_status ?? '') === (string) $rawStatus
            && (string) ($order->courier_raw_status_bucket ?? '') === (string) $bucket
            && (string) ($order->courier_raw_status_at ?? '') === (string) $rawAt
        ) {
            $skipped++;
            continue;
        }

        $this->line('  [' . ($dryRun ? 'dry' : 'set') . "] #{$order->id} status={$order->status} raw={$rawStatus} bucket={$bucket}");

        if ($dryRun) {
            $updated++;
            continue;
        }

        $order->update([
            'courier_raw_status' => $rawStatus,
            'courier_raw_status_bucket' => $bucket,
            'courier_raw_status_at' => $rawAt,
        ]);
        $updated++;
    }

    $this->line('');
    $this->info('Done. updated=' . $updated . ' skipped=' . $skipped . ' dry_run=' . ($dryRun ? 'yes' : 'no'));
    return self::SUCCESS;
})->purpose('Backfill orders.courier_raw_status_* so Farder Mirror has data immediately');
