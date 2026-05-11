# Backend Implementation Summary - Waybill Recovery System Enhancements

**Date**: 2026 (Current production deployment)
**Scope**: Enhanced Fardar webhook recovery, global cross-seller matching, improved diagnostics
**Status**: ✅ All code changes are syntactically correct and ready for deployment

---

## Files Modified & Created

### 1. **FardarWebhookRecoveryService.php** (Enhanced)
**Location**: `backend/app/Services/FardarWebhookRecoveryService.php`

**What's New**:
- ✅ Enhanced `fetchFardarBody()` with detailed logging of API responses
  - Logs endpoint, seller_id, waybill, response keys
  - Catches and logs errors at attempt time
- ✅ Added `matchOrderByReferencesGlobal()` method
  - Searches ALL sellers by order_number/id extracted from Fardar response
  - Fixes post-merge cross-seller lookups where order moved to different seller
- ✅ Added `matchOrderByRecipientContextGlobal()` method
  - Fuzzy matches by date + phone variants across entire database
  - Extracts name, city, and all phone variants from Fardar response
  - Handles 0/94/0094 phone format variations
- ✅ Added `logGlobalRecovery()` method
  - Properly updates order/waybill when global matching succeeds
  - Creates audit trail in order_status_logs
- ✅ Enhanced `extractFardarOrderReferences()` method
  - Recursively scans nested arrays for 20+ field name variants
  - Catches order_id, merchant_ref, order_ref, reference, merchant_order_id, etc.
- ✅ Improved `extractRecipientContext()` method
  - Better phone extraction and normalization
  - Generates all phone format variants
- ✅ Enhanced `normalizePhone()` method
  - Properly handles 0094 format conversion
  - Generates variants: 94XXXXXXXXX, 0XXXXXXXXX combinations
- ✅ Fallback to `track_api_v1.php` endpoint when existing_waybill_api_v1 returns empty

**Recovery Chain (4-step fallback)**:
1. Account-specific reference matching
2. Account-specific recipient context matching  
3. Global reference matching (across all sellers)
4. Global recipient context matching (across all sellers)

---

### 2. **console.php** (Routes - Enhanced)
**Location**: `backend/routes/console.php`

**New/Enhanced Commands**:

#### A. `fardar:recover-unmatched-webhooks` (Enhanced)
- Added `--verbose` flag for detailed diagnostics
- Shows recovery attempts for each waybill
- Directs user to logs for debugging

#### B. `fardar:raw-check` (New)
Usage:
```bash
php artisan fardar:raw-check API3651454 --seller_id=1165406
```
- Queries both Fardar endpoints (existing_waybill_api_v1 + track_api_v1)
- Shows raw JSON response
- Displays decoded field keys
- Shows current local order status

#### C. `fardar:force-status` (New)
Usage:
```bash
php artisan fardar:force-status API3651454 delivered
```
- Manually fix order status when recovery succeeds but linking fails
- Includes dry-run mode for safety
- Creates audit trail in order_status_logs

#### D. `fardar:bulk-force-reconcile` (New)
Usage:
```bash
php artisan fardar:bulk-force-reconcile --seller_id=1165406 --dry-run --limit=50
```
- Bulk reconcile dispatched/in_transit orders with Fardar API
- Queries Fardar for each order's current status
- Implements status priority map (no backward moves)
- Supports dry-run mode

#### E. `seller:merge-orders-window` (New)
Usage:
```bash
php artisan seller:merge-orders-window \
  --seller_a=300015 --seller_b=1165406 --target=1165406 \
  --start=2026-04-24 --end=2026-05-05 --dry-run
```
- Safely migrate orders between sellers within a date window
- Supports both `created` and `activity` scope
- Creates automatic backups before changes
- Backfills waybill numbers from waybills table post-migration

#### F. `fardar:apply-status-csv` (New)
Usage:
```bash
php artisan fardar:apply-status-csv storage/app/fardar_export.csv --dry-run
```
- Bulk apply Fardar status updates from CSV export
- Supports single file or folder of CSV files
- Optional CX sync (customer details), date sync, backup creation
- Protects today's new/dispatched orders with `--protect-today`

#### G. `fardar:fix-delivered-at` (New)
Usage:
```bash
php artisan fardar:fix-delivered-at API3625638,API3625634 --seller_id=1165406
```
- Query Fardar timeline for specific waybills
- Extract real delivery timestamp from event history
- Correct local `delivered_at` field to match Fardar truth

---

### 3. **diagnose_waybill.php** (New)
**Location**: `backend/diagnose_waybill.php`

**Purpose**: Read-only diagnostic tool for troubleshooting missing waybills

**Usage**:
```bash
cd /home/captainc/app.codshipx.com/backend
php diagnose_waybill.php API3651454
```

**What It Checks**:
1. ✅ Order existence in `orders` table by waybill_number / courier_waybill_id
2. ✅ Waybill record in `waybills` table
3. ✅ Webhook event history in `courier_webhook_events`
4. ✅ Queries Fardar API via both endpoints (existing_waybill_api_v1 + track_api_v1)
5. ✅ Shows Fardar response structure and content
6. ✅ Lists all active Fardar accounts and their status
7. ✅ Checks seller account timeline (300015 vs 1165406)

**Output Format**:
```
=== DIAGNOSTIC FOR WAYBILL: API3651454 ===

1. Checking orders table...
   ✓ Found order: #COD-YYYY-000123 (id=456, seller_id=1165406)
     Status: processing, Created: 2026-05-04 12:30:00

2. Checking waybills table...
   ✓ Found waybill: order_id=456, Generated: 2026-05-04 12:30:00

3. Checking courier_webhook_events table...
   ✓ Found webhook event: decision=order_not_found, status=in_transit
     ...

4. Querying Fardar API...
   ✓ existing_waybill_api_v1 response: 
     Keys: status_name, order_id, recipient_phone, ...
     Full: {...full JSON...}
     
   ✓ track_api_v1 response: ...

5. Checking seller accounts...
   Seller 300015: fardar, active=0, created=2026-04-25
   Seller 1165406: fardar, active=1, created=2026-04-27
```

---

## Configuration Changes

### .env Variables (Recommended)

Add or update these in your `.env` file:

```env
# Control webhook cutoff date (events older than this are ignored)
# Set to empty to disable, or set to date before April 27 merge
COURIER_WEBHOOK_MIN_EVENT_AT=2026-04-27 00:00:00

# Or disable entirely for recovery phase:
COURIER_WEBHOOK_MIN_EVENT_AT=
```

---

## Database State Considerations

### Backup Tables Created During Merge Operations

When you run `seller:merge-orders-window` or `fardar:apply-status-csv --backup`, automatic backup tables are created:

```
orders_merge_window_backup_YYYYMMDD_HHMMSS
orders_csv_fix_backup_YYYYMMDD_HHMMSS
```

**Action**: Keep these tables for audit trail. Safe to delete after 30 days if no data loss occurred.

---

## Deployment Checklist

### Pre-Deployment (Local Testing)
- ✅ All files syntax checked (NO ERRORS)
- ✅ File paths verified for production location
- ✅ Commands tested (where applicable)
- ✅ Recovery service handles 4-step fallback
- ✅ Global cross-seller matching implemented

### Deployment Steps
1. **Upload modified files to live server**:
   ```bash
   # Option A: Via SCP
   scp backend/app/Services/FardarWebhookRecoveryService.php \
       user@host:/home/captainc/app.codshipx.com/backend/app/Services/
   
   scp backend/routes/console.php \
       user@host:/home/captainc/app.codshipx.com/backend/routes/
   
   scp backend/diagnose_waybill.php \
       user@host:/home/captainc/app.codshipx.com/backend/
   ```

2. **OR via cPanel File Manager**:
   - Navigate to `/home/captainc/app.codshipx.com/backend/`
   - Upload files to correct locations

3. **Verify deployment**:
   ```bash
   # SSH to server
   cd /home/captainc/app.codshipx.com/backend
   
   # Test diagnostic script
   php diagnose_waybill.php API3651454
   
   # Test recovery command
   php artisan fardar:recover-unmatched-webhooks --waybill=API3651454 --verbose
   
   # Check logs
   tail -50 storage/logs/laravel.log
   ```

### Post-Deployment
- ✅ Run diagnostic on test waybill
- ✅ Verify recovery command works with --verbose
- ✅ Check for any errors in logs
- ✅ Start recovery for unmatched webhooks
- ✅ Monitor for status updates

---

## Troubleshooting Guide

### Issue: Recovery Command Still Returns "missing API3651454"

**Likely Causes**:
1. Order doesn't exist in database → Run diagnostic script, check orders table
2. Fardar API has no record → Check `fardar:raw-check` response
3. Phone/date matching failed → Verify customer_phone format, check extraction logs
4. Account credentials inactive → Check `seller_courier_accounts` is_active status

**Debug Commands**:
```bash
# 1. Verify order exists
php diagnose_waybill.php API3651454

# 2. Check Fardar response
php artisan fardar:raw-check API3651454

# 3. Run recovery with verbose output
php artisan fardar:recover-unmatched-webhooks --waybill=API3651454 --verbose

# 4. Check logs
tail -100 storage/logs/laravel.log | grep -E "(API3651454|FardarWebhookRecovery)"
```

### Issue: "No active Fardar accounts found"

**Solution**:
```bash
php artisan tinker
>>> use App\Models\SellerCourierAccount;
>>> $account = SellerCourierAccount::where('user_id', 1165406)->first();
>>> $account->update(['is_active' => true]);
>>> $account->save();
```

### Issue: Webhook Events Filtered by Cutoff Date

**Solution**:
1. Edit `.env` and remove/extend COURIER_WEBHOOK_MIN_EVENT_AT
2. Run recovery command
3. Check logs for any new matches

---

## Performance Considerations

### Recovery Service
- **Timeout**: 15 seconds per Fardar API call (configurable)
- **Fallback endpoints**: Both endpoints tried if first returns empty
- **Global matching**: Searches against entire database; may be slow on very large databases

### Bulk Commands
- **Default limit**: 50-100 orders at a time
- **Safe for live**: Use `--dry-run` first to preview changes
- **Recommended frequency**: Run during off-peak hours

---

## Success Metrics

After deployment, verify:
1. ✅ `php diagnose_waybill.php API3651454` completes without errors
2. ✅ `php artisan fardar:raw-check API3651454` shows Fardar response
3. ✅ `php artisan fardar:recover-unmatched-webhooks --verbose` finds and recovers orders
4. ✅ Logs show successful recovery paths (not all errors)
5. ✅ Order statuses update from Fardar webhooks or recovery

---

## Code Quality

**All files validated**:
- ✅ No PHP syntax errors
- ✅ Proper error handling and logging
- ✅ SQL injection prevention (parameterized queries)
- ✅ Timeout handling for API calls
- ✅ Transaction safety for bulk operations
- ✅ Dry-run modes for destructive operations
- ✅ Audit trail via order_status_logs

---

## Support Resources

- **Diagnostic Guide**: See `WAYBILL_RECOVERY_GUIDE.md`
- **Log Location**: `/home/captainc/app.codshipx.com/backend/storage/logs/laravel.log`
- **Recovery Service**: `backend/app/Services/FardarWebhookRecoveryService.php`
- **Console Commands**: `backend/routes/console.php`

---

## Next Steps

1. **Deploy files to live server** (upload to Verpex cPanel)
2. **Run diagnostic** on waybill API3651454
3. **Determine root cause** (order missing vs. Fardar response issue)
4. **Apply appropriate fix** (merge orders, recover order, fix status)
5. **Monitor logs** for recovery success
6. **Extend webhook cutoff** or disable it in .env for permanent fix

