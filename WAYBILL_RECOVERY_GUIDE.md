# Waybill Recovery & Diagnostic Guide - April 27 Seller Merge Recovery

## Status
**Problem**: Waybill `API3651454` (created May 4, 2026) missing from processing orders; recovery service cannot match it.

**Root Cause**: Likely due to April 27, 2026 seller merge (300015 → 1165406) affecting order-to-seller mapping or Fardar API response structure.

---

## Quick Diagnostic (START HERE)

### Step 1: Run Diagnostic Script (On Your Live Server)

```bash
cd /home/captainc/app.codshipx.com/backend

# Check if order exists at all
php diagnose_waybill.php API3651454
```

**What to look for:**
- **✓ Order found** → Order exists; investigate why recovery service can't match it
- **✗ Order NOT found** → Fundamental issue: order doesn't exist in database post-merge

### Step 2: Query Fardar Directly for Raw Response

```bash
# Check what Fardar API actually returns for this waybill
php artisan fardar:raw-check API3651454 --seller_id=1165406
```

**What to look for:**
- API response contains order reference? Check payload keys
- Status name returned? Should be something like "dispatched", "in_transit", etc.
- Empty response? Fardar has no record or account credentials are inactive

### Step 3: Check Webhook Event History

```bash
# Check what happened when webhook tried to process this waybill
php artisan tinker
>>> use App\Models\CourierWebhookEvent;
>>> CourierWebhookEvent::where('waybill_number', 'API3651454')->get();
```

**What to look for:**
- `decision = 'order_not_found'` → Webhook couldn't find order, recovery task should attempt recovery
- `decision = 'old_event_ignored'` → Webhook was filtered by cutoff date (check config/cod.php)
- No events at all → Webhook never reached your system for this waybill

---

## Enhanced Recovery Tools (What I've Added to Backend)

### 1. Improved Recovery Service
✅ Now tries **4 recovery paths in sequence**:
1. **Account-specific references** - Matches by order_number/id extracted from Fardar response
2. **Account-specific context** - Fuzzy matches by date + phone variants across account
3. **Global references** - Searches ALL sellers for matching order_number/id (post-merge fix)
4. **Global context** - Fuzzy matches by date + phone across entire database (post-merge fix)

✅ **Fallback endpoints**:
- Primary: `existing_waybill_api_v1.php` (for existing waybills)
- Fallback: `track_api_v1.php` (when primary returns empty)

✅ **Enhanced logging**:
- All Fardar API calls logged with response keys
- All matching attempts logged
- Phone variants and date extraction logged

### 2. Recovery Command with Verbose Mode

```bash
# Run with diagnostic output to see why recovery is failing
php artisan fardar:recover-unmatched-webhooks --waybill=API3651454 --verbose

# Check logs for details
tail -f storage/logs/laravel.log
```

### 3. Raw API Check Command

```bash
# See exactly what Fardar returns (both endpoints)
php artisan fardar:raw-check API3651454 --seller_id=1165406

# Output shows:
# - HTTP status codes
# - Raw JSON response
# - Decoded field keys
# - Current local order status
```

### 4. Manual Status Fix (If Order Exists)

```bash
# Force order status to correct value if recovery found the order but couldn't link it
php artisan fardar:force-status API3651454 delivered --dry-run
php artisan fardar:force-status API3651454 delivered
```

---

## Configuration Issues to Check

### Check Webhook Cutoff Date

```bash
php artisan tinker
>>> config('cod.courier_webhook_min_event_at')
```

**Expected**: `'2026-04-27 00:00:00'` (matches seller merge date)

**If problem**: Cutoff is filtering May 4 events
- Check `.env` for `COURIER_WEBHOOK_MIN_EVENT_AT`
- If not set in `.env`, falls back to `config/cod.php` hardcoded value
- **Solution**: Remove or extend cutoff after merge recovery

### Check Fardar Account Status

```bash
php artisan tinker
>>> use App\Models\SellerCourierAccount;
>>> SellerCourierAccount::whereIn('user_id', [300015, 1165406])->get(['user_id', 'courier_name', 'is_active', 'client_id']);
```

**Expected:**
- Seller 1165406 has active Fardar account
- Account has valid `client_id` and `api_key`

**If problem**:
- Account marked `is_active = 0` → Reactivate it
- Account credentials empty → Update them
- Account missing entirely → Create new account for merged seller

---

## Problem Scenarios & Solutions

### Scenario A: Order NOT Found (Diagnostic Script Shows No Result)

**Problem**: Order ID wasn't migrated during seller merge.

**Solutions**:
1. **Check backup tables** for pre-merge state:
   ```bash
   php artisan tinker
   >>> use App\Models\Order;
   >>> Order::where('order_number', 'like', '%651454%')->get();
   ```

2. **If order exists under old seller (300015)**:
   ```bash
   # Migrate orders from old seller to new seller for the merge window
   php artisan seller:merge-orders-window \
     --seller_a=300015 --seller_b=1165406 --target=1165406 \
     --start=2026-04-24 --end=2026-05-05 --dry-run
   
   # Review output, then run without --dry-run to apply
   ```

3. **If order is completely lost**:
   - Check database backups for pre-April 27 state
   - May need to restore from backup or manually recreate order

### Scenario B: Order Found But Not Matching (Recovery Returns "missing")

**Problem**: Fardar response doesn't contain usable order reference, or phone/date matching fails.

**Solutions**:
1. **Inspect Fardar response** for order references:
   ```bash
   php artisan fardar:raw-check API3651454 --seller_id=1165406
   # Look for: order_id, merchant_ref, order_number, reference in response
   ```

2. **If response has recipient data but no reference**:
   - Recovery service will fuzzy-match by phone + date
   - Ensure `customer_phone` in orders table matches the normalized phone in Fardar response
   - Test phone variants: 94XXXXXXXXX, 0XXXXXXXXX, +94XXXXXXXXX

3. **If Fardar response is empty**:
   - Account credentials may be wrong
   - Fardar API may not have this waybill (lost in transit)
   - **Try fallback endpoint**:
     ```bash
     php artisan fardar:raw-check API3651454 --seller_id=300015
     ```
     (If merge created separate accounts, old seller might have the record)

### Scenario C: Webhook Never Reached System (No Webhook Event in DB)

**Problem**: Fardar webhook wasn't received or was filtered.

**Solutions**:
1. **Check webhook cutoff**:
   ```bash
   # Remove time-based cutoff temporarily to allow recovery
   # Edit .env: COURIER_WEBHOOK_MIN_EVENT_AT=
   # Or set to much older date: COURIER_WEBHOOK_MIN_EVENT_AT=2026-01-01
   ```

2. **Manually trigger recovery**:
   ```bash
   # Even without webhook event, recovery service can query Fardar directly
   php artisan tinker
   >>> use App\Services\FardarWebhookRecoveryService;
   >>> app(FardarWebhookRecoveryService::class)->recoverOrderByWaybill('API3651454', 'manual_recovery')
   ```

3. **If order found by recovery**:
   ```bash
   # Link the recovered order to the waybill manually
   php artisan fardar:force-status API3651454 processing
   # (or whatever correct status should be)
   ```

---

## Manual Recovery Workflow (If Automatic Recovery Fails)

### Step 1: Verify Order Exists

```bash
php artisan tinker
>>> $order = Order::where('waybill_number', 'API3651454')->orWhere('courier_waybill_id', 'API3651454')->first();
>>> $order ? "Found: {$order->order_number}" : "NOT FOUND";
```

### Step 2: If Order Found - Link Waybill

```bash
php artisan tinker
>>> $order = Order::where('order_number', 'COD-YYYY-000123')->first(); // Replace with actual order_number
>>> $order->update(['waybill_number' => 'API3651454', 'courier_waybill_id' => 'API3651454']);
>>> $order->save();
```

### Step 3: If Order NOT Found - Create or Restore

```bash
# Check backup tables for pre-merge data
php artisan tinker
>>> use Illuminate\Support\Facades\DB;
>>> DB::table('orders_merge_window_backup_XXXXX')->where('order_number', 'like', '%651454%')->first();

# If found in backup, restore it
>>> $backup = DB::table('orders_merge_window_backup_XXXXX')->where('order_number', 'COD-YYYY-000123')->first();
>>> Order::create((array) $backup);
```

---

## Permanent Fixes for Post-Merge Stability

### 1. Disable/Extend Webhook Cutoff

**File**: `.env`

```env
# Option A: Disable cutoff (allow all events)
COURIER_WEBHOOK_MIN_EVENT_AT=

# Option B: Set to beginning of time
COURIER_WEBHOOK_MIN_EVENT_AT=2020-01-01 00:00:00

# Option C: Set to after merge is complete
COURIER_WEBHOOK_MIN_EVENT_AT=2026-04-28 00:00:00
```

### 2. Verify SellerCourierAccount Consolidation

```bash
php artisan tinker
>>> use App\Models\SellerCourierAccount;
>>> SellerCourierAccount::where('user_id', 300015)->get();
>>> SellerCourierAccount::where('user_id', 1165406)->get();

# Expected: seller 1165406 has the active account (1-to-1 UNIQUE constraint)
# If both exist, merge logic should have deleted the old one or transferred credentials
```

### 3. Run Status Reconciliation After Recovery

```bash
# After fixing waybills, sync statuses from Fardar
php artisan fardar:bulk-force-reconcile --seller_id=1165406 --dry-run --limit=50

# Review output, then run without --dry-run
php artisan fardar:bulk-force-reconcile --seller_id=1165406 --limit=50
```

### 4. Backfill Missing Waybills

```bash
# For any orders created during merge but missing waybill numbers
php artisan fardar:import-waybill-map \
  storage/app/fardar_waybill_map.csv \
  --seller_id=1165406 \
  --limit=1000
```

---

## Support Information

### Files I've Enhanced:
1. **FardarWebhookRecoveryService.php**
   - Added global fallback recovery (cross-seller matching)
   - Enhanced phone normalization (0/94/0094 format variants)
   - Improved logging at every step
   - Added fallback to `track_api_v1.php` endpoint

2. **console.php (routes/)**
   - Added `--verbose` flag to recovery command
   - Added diagnostic commands: `fardar:raw-check`, `fardar:force-status`, `fardar:bulk-force-reconcile`
   - Added diagnostic script: `diagnose_waybill.php`

3. **WebhookController.php** & **config/cod.php**
   - Webhook cutoff filtering (controllable via `.env`)
   - Recovery integration on webhook unmatch

### Critical Logs to Check:
- `storage/logs/laravel.log` - All recovery service logs, API calls, matching attempts
- `storage/logs/webhook.log` - Webhook receipt and processing (if configured)

### Database Tables to Monitor:
- `orders` - Main order records (check `seller_id`, `waybill_number`)
- `waybills` - Waybill-specific data (check `order_id` linkage)
- `courier_webhook_events` - Webhook processing history (check `decision` field)
- `order_status_logs` - Order status changes (audit trail)

---

## Next Steps

1. **Run diagnostic script** to determine if order exists
2. **Check Fardar response** for order references
3. **Review webhook events** to understand processing flow
4. **Apply appropriate fix** based on findings
5. **Verify recovery** and status reconciliation
6. **Update `.env`** with permanent webhook cutoff fix

**Questions?** Check logs first:
```bash
tail -100 /home/captainc/app.codshipx.com/backend/storage/logs/laravel.log | grep API3651454
```

