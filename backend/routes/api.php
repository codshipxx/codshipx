<?php

use App\Http\Controllers\Auth\AuthController;
use App\Http\Controllers\Auth\GoogleAuthController;
use App\Http\Controllers\Seller\OrderController as SellerOrderController;
use App\Http\Controllers\Seller\KycController as SellerKycController;
use App\Http\Controllers\Seller\CreditController as SellerCreditController;
use App\Http\Controllers\Seller\ProductController as SellerProductController;
use App\Http\Controllers\Seller\BulkOrderController;
use App\Http\Controllers\Seller\GrnController;
use App\Http\Controllers\Seller\InventoryReturnController;
use App\Http\Controllers\Seller\FinanceController;
use App\Http\Controllers\Seller\ReportController;
use App\Http\Controllers\Seller\ContactController;
use App\Http\Controllers\Seller\NoteController;
use App\Http\Controllers\Seller\SmsGatewayController;
use App\Http\Controllers\Seller\SmsConfigController;
use App\Http\Controllers\Seller\StoreController;
use App\Http\Controllers\Seller\StoreUserController;
use App\Http\Controllers\Seller\WaybillRangeController;
use App\Http\Controllers\Seller\CxLookupController;
use App\Http\Controllers\Admin\CreditPackageController as AdminCreditPackageController;
use App\Http\Controllers\Admin\KycController as AdminKycController;
use App\Http\Controllers\Admin\SellerController as AdminSellerController;
use App\Http\Controllers\Admin\ReportController as AdminReportController;
use App\Http\Controllers\Admin\SettingsController as AdminSettingsController;
use App\Http\Controllers\Admin\DirectoryController as AdminDirectoryController;
use App\Http\Controllers\Admin\ReviewController as AdminReviewController;
use App\Http\Controllers\Admin\NotificationController as AdminNotificationController;
use App\Http\Controllers\Seller\NotificationController as SellerNotificationController;
use App\Http\Controllers\Public\DirectoryController;
use App\Http\Controllers\Public\CustomerController;
use App\Http\Controllers\KycDocumentController;
use Illuminate\Support\Facades\Route;
use App\Http\Controllers\WebhookController;

// ── Health Check (for Railway / Render) ─────────────────────────
Route::get('/health', fn() => response()->json(['status' => 'ok', 'service' => 'DeliverLK API', 'timestamp' => now()]));

// ── Courier Webhook (no auth — secured via X-Webhook-Secret header) ──
Route::get('/webhook/courier',  [WebhookController::class, 'test']);
Route::post('/webhook/courier', [WebhookController::class, 'courierStatus']);

// ── PayHere Payment Notification (public — called server-to-server by PayHere) ──
Route::post('/seller/credits/payment/notify', [SellerCreditController::class, 'paymentNotify']);

// ── KYC document serving (requires auth token) ───────────────────────────
Route::get('/kyc/doc/{kycId}/{field}', [KycDocumentController::class, 'show'])
    ->middleware('auth:sanctum');

// ── Public Routes ────────────────────────────────────────────────
Route::prefix('auth')->group(function () {
    Route::post('/register',              [AuthController::class, 'register']);
    Route::post('/register/verify',       [AuthController::class, 'verifyRegistration']);
    Route::post('/register/verify-email', [AuthController::class, 'verifyEmail'])->middleware('auth:sanctum');
    Route::post('/register/resend-email', [AuthController::class, 'resendEmailOtp'])->middleware('auth:sanctum');
    Route::post('/login',                 [AuthController::class, 'login']);
    Route::post('/password/send-otp',     [AuthController::class, 'sendPasswordResetOtp']);
    Route::post('/password/reset',        [AuthController::class, 'resetPassword']);
    // Google OAuth
    Route::post('/google',                [GoogleAuthController::class, 'handleGoogle']);
    Route::post('/google/send-otp',       [GoogleAuthController::class, 'sendMobileOtp']);
    Route::post('/google/complete',       [GoogleAuthController::class, 'completeRegistration']);
});

// Public seller directory
Route::get('/directory', [DirectoryController::class, 'index']);
Route::get('/directory/{id}', [DirectoryController::class, 'show']);

// Public: top sellers for homepage
Route::get('/public/top-sellers', [CustomerController::class, 'topSellers']);

// Public: cities list for city→district auto-select
Route::get('/public/cities', [CustomerController::class, 'cities']);

// Public: seller lookup by client_id
Route::get('/public/seller/{clientId}', [CustomerController::class, 'sellerByClientId']);

// Public: seller search by client_id or name
Route::get('/public/sellers/search', [CustomerController::class, 'searchSellers']);

// Public: seller reviews (read)
Route::get('/public/sellers/{sellerId}/reviews', [CustomerController::class, 'sellerReviews']);

// Public: CX OTP + submit review (CX must be verified via OTP)
Route::post('/public/cx/otp/send',    [CustomerController::class, 'sendCxOtp']);
Route::post('/public/cx/otp/verify',  [CustomerController::class, 'verifyCxOtp']);
Route::post('/public/reviews',        [CustomerController::class, 'submitReview']);

// ── Authenticated Routes ─────────────────────────────────────────
Route::middleware('auth:sanctum')->group(function () {

    Route::post('/auth/logout', [AuthController::class, 'logout']);
    Route::get('/auth/me',      [AuthController::class, 'me']);
    Route::match(['patch', 'put', 'post'], '/auth/theme', [AuthController::class, 'updateTheme']);

    // ── Seller Routes ────────────────────────────────────────────
    Route::middleware('seller')->prefix('seller')->group(function () {

        // Orders
        Route::get('/orders',               [SellerOrderController::class, 'index']);
        Route::post('/orders',              [SellerOrderController::class, 'store']);
        Route::get('/orders/stats',         [SellerOrderController::class, 'stats']);
        Route::get('/orders/fardar-stats',  [SellerOrderController::class, 'fardarStats']);
        Route::post('/orders/sync-status',  [SellerOrderController::class, 'syncStatus']);
        Route::get('/orders/{id}',          [SellerOrderController::class, 'show']);
        Route::patch('/orders/{id}/cancel', [SellerOrderController::class, 'cancel']);
        Route::patch('/orders/{id}/status', [SellerOrderController::class, 'updateStatus']);
        Route::patch('/orders/{id}',        [SellerOrderController::class, 'updateOrder']);
        Route::get('/orders/{id}/waybill',  [SellerOrderController::class, 'downloadWaybill']);
        Route::get('/orders/{id}/invoice',  [SellerOrderController::class, 'downloadInvoice']);
        Route::get('/orders/{id}/notes',    [SellerOrderController::class, 'getNotes']);
        Route::post('/orders/{id}/notes',   [SellerOrderController::class, 'addNote']);
        Route::get('/orders/{id}/remarks',  [SellerOrderController::class, 'remarks']);

        // Inventory (Products)
        Route::get('/products',         [SellerProductController::class, 'index']);
        Route::post('/products',        [SellerProductController::class, 'store']);
        Route::put('/products/{id}',    [SellerProductController::class, 'update']);
        Route::delete('/products/{id}', [SellerProductController::class, 'destroy']);

        // Bulk Orders
        Route::get('/bulk/template',  [BulkOrderController::class, 'template']);
        Route::post('/bulk/upload',   [BulkOrderController::class, 'upload']);
        Route::post('/bulk/confirm',  [BulkOrderController::class, 'confirm']);

        // GRN (also accept /grns alias used by frontend)
        Route::get('/grns',         [GrnController::class, 'index']);
        Route::post('/grns',        [GrnController::class, 'store']);
        Route::delete('/grns/{id}', [GrnController::class, 'destroy']);
        Route::get('/grn',          [GrnController::class, 'index']);
        Route::get('/grn/today',    [GrnController::class, 'today']);
        Route::post('/grn',         [GrnController::class, 'store']);
        Route::delete('/grn/{id}',  [GrnController::class, 'destroy']);

        // Inventory Returns
        Route::get('/inventory-returns',          [InventoryReturnController::class, 'index']);
        Route::post('/inventory-returns/verify',  [InventoryReturnController::class, 'verifyWaybill']);
        Route::post('/inventory-returns',         [InventoryReturnController::class, 'store']);

        // KYC
        Route::get('/kyc',    [SellerKycController::class, 'show']);
        Route::post('/kyc',   [SellerKycController::class, 'submit']);

        // Credits
        Route::get('/credits/transactions',        [SellerCreditController::class, 'transactions']);
        Route::get('/credits/packages',            [SellerCreditController::class, 'packages']);
        Route::get('/credits/batches',             [SellerCreditController::class, 'batches']);
        Route::post('/credits/payment/initiate',   [SellerCreditController::class, 'initiatePayment']);

        // ── Finance ──────────────────────────────────────────────────
        // Expenses
        Route::get('/finance/expenses',             [FinanceController::class, 'expensesList']);
        Route::post('/finance/expenses',            [FinanceController::class, 'expenseStore']);
        Route::put('/finance/expenses/{id}',        [FinanceController::class, 'expenseUpdate']);
        Route::delete('/finance/expenses/{id}',     [FinanceController::class, 'expenseDestroy']);
        // COD Payments
        Route::get('/finance/cod-received',         [FinanceController::class, 'codReceived']);
        Route::get('/finance/cod-pending',          [FinanceController::class, 'codPending']);
        Route::patch('/finance/cod/{id}/paid',      [FinanceController::class, 'markCodPaid']);
        Route::patch('/finance/cod/{id}/unpaid',    [FinanceController::class, 'markCodUnpaid']);
        // General Payments
        Route::get('/finance/general-payments',        [FinanceController::class, 'generalPaymentsList']);
        Route::post('/finance/general-payments',       [FinanceController::class, 'generalPaymentStore']);
        Route::delete('/finance/general-payments/{id}',[FinanceController::class, 'generalPaymentDestroy']);
        // Marketing Expenses
        Route::get('/finance/marketing',            [FinanceController::class, 'marketingList']);
        Route::post('/finance/marketing',           [FinanceController::class, 'marketingStore']);
        Route::delete('/finance/marketing/{id}',    [FinanceController::class, 'marketingDestroy']);
        // Couriers
        Route::get('/finance/couriers',             [FinanceController::class, 'couriersList']);

        // ── Reports ──────────────────────────────────────────────────
        Route::get('/reports/orders',               [ReportController::class, 'orders']);
        Route::get('/reports/orders/export',        [ReportController::class, 'ordersExport']);
        Route::get('/reports/inventory',            [ReportController::class, 'inventory']);
        Route::get('/reports/inventory/export',     [ReportController::class, 'inventoryExport']);
        Route::get('/reports/delivery',             [ReportController::class, 'delivery']);
        Route::get('/reports/delivery/export',      [ReportController::class, 'deliveryExport']);
        Route::get('/reports/grn',                  [ReportController::class, 'grn']);
        Route::get('/reports/grn/export',           [ReportController::class, 'grnExport']);
        Route::get('/reports/expenses',             [ReportController::class, 'expenses']);
        Route::get('/reports/expenses/export',      [ReportController::class, 'expensesExport']);
        Route::get('/reports/income',               [ReportController::class, 'income']);
        Route::get('/reports/income/export',        [ReportController::class, 'incomeExport']);
        Route::get('/reports/customers',            [ReportController::class, 'customers']);
        Route::get('/reports/customers/export',     [ReportController::class, 'customersExport']);
        Route::get('/reports/profit-loss',          [ReportController::class, 'profitLoss']);
        Route::get('/reports/item-profit-loss',     [ReportController::class, 'itemProfitLoss']);
        Route::get('/reports/item-profit-loss/export', [ReportController::class, 'itemProfitLossExport']);
    });

    // ── Admin Routes ─────────────────────────────────────────────
    Route::middleware('admin')->prefix('admin')->group(function () {

        // Dashboard
        Route::get('/dashboard', [AdminSellerController::class, 'dashboard']);

        // Sellers
        Route::get('/sellers',                          [AdminSellerController::class, 'index']);
        Route::get('/sellers/{id}',                     [AdminSellerController::class, 'show']);
        Route::post('/sellers/{id}/credits',            [AdminSellerController::class, 'assignCredits']);
        Route::patch('/sellers/{id}/status',            [AdminSellerController::class, 'updateStatus']);

        // KYC
        Route::get('/kyc',                              [AdminKycController::class, 'index']);
        Route::post('/kyc/{id}/approve',                [AdminKycController::class, 'approve']);
        Route::patch('/kyc/{id}/courier-account',       [AdminKycController::class, 'updateCourierAccount']);
        Route::post('/kyc/{id}/reject',                 [AdminKycController::class, 'reject']);

        // Orders
        Route::get('/orders',                 [\App\Http\Controllers\Admin\OrderController::class, 'index']);
        Route::get('/orders/{id}/waybill',    [\App\Http\Controllers\Admin\OrderController::class, 'downloadWaybill']);
        Route::patch('/orders/{id}/status',   [\App\Http\Controllers\Admin\OrderController::class, 'updateStatus']);
        Route::post('/orders/{id}/fake',      [\App\Http\Controllers\Admin\OrderController::class, 'markFake']);

        // Admin Reports
        Route::get('/reports/orders',         [AdminReportController::class, 'orders']);
        Route::get('/reports/orders/export',  [AdminReportController::class, 'ordersExport']);
        Route::get('/reports/sellers',        [AdminReportController::class, 'sellers']);
        Route::get('/reports/sellers/export', [AdminReportController::class, 'sellersExport']);
        Route::get('/reports/cod-summary',    [AdminReportController::class, 'codSummary']);
        Route::get('/reports/revenue',        [AdminReportController::class, 'revenue']);
        Route::get('/reports/credits',        [AdminReportController::class, 'credits']);

        // Settings
        Route::get('/settings',               [AdminSettingsController::class, 'index']);
        Route::put('/settings',               [AdminSettingsController::class, 'update']);
        Route::post('/settings/reset',        [AdminSettingsController::class, 'resetDefaults']);

        // Credit Packages — settings route MUST come before {id} to avoid conflict
        Route::get('/credit-packages',                  [AdminCreditPackageController::class, 'index']);
        Route::post('/credit-packages',                 [AdminCreditPackageController::class, 'store']);
        Route::put('/credit-packages/settings/save',    [AdminCreditPackageController::class, 'updateSettings']);
        Route::put('/credit-packages/{id}',             [AdminCreditPackageController::class, 'update']);
        Route::delete('/credit-packages/{id}',          [AdminCreditPackageController::class, 'destroy']);

        // Directory Management
        Route::get('/directory',                       [AdminDirectoryController::class, 'index']);
        Route::post('/directory/{userId}/add',         [AdminDirectoryController::class, 'add']);
        Route::patch('/directory/{userId}/toggle',     [AdminDirectoryController::class, 'toggle']);
        Route::put('/directory/{userId}',              [AdminDirectoryController::class, 'update']);
        Route::delete('/directory/{userId}',           [AdminDirectoryController::class, 'remove']);
    });

    // ── Seller CRM / Company routes ──────────────────────────────
    Route::middleware('seller')->prefix('seller')->group(function () {

        // Contacts
        Route::get('/contacts',              [ContactController::class, 'index']);
        Route::post('/contacts',             [ContactController::class, 'store']);
        Route::put('/contacts/{id}',         [ContactController::class, 'update']);
        Route::delete('/contacts/{id}',      [ContactController::class, 'destroy']);

        // Notes
        Route::get('/notes',                 [NoteController::class, 'index']);
        Route::post('/notes',                [NoteController::class, 'store']);
        Route::put('/notes/{id}',            [NoteController::class, 'update']);
        Route::delete('/notes/{id}',         [NoteController::class, 'destroy']);

        // SMS Configurations
        Route::get('/sms-config/status-codes', [SmsConfigController::class, 'statusCodes']);
        Route::get('/sms-config',              [SmsConfigController::class, 'index']);
        Route::post('/sms-config',             [SmsConfigController::class, 'store']);
        Route::put('/sms-config/{id}',         [SmsConfigController::class, 'update']);
        Route::delete('/sms-config/{id}',      [SmsConfigController::class, 'destroy']);

        // Seller SMS Gateway (own credentials for CX notifications)
        Route::get('/sms-gateway',              [SmsGatewayController::class, 'show']);
        Route::post('/sms-gateway',             [SmsGatewayController::class, 'save']);
        Route::post('/sms-gateway/test',        [SmsGatewayController::class, 'test']);
        Route::post('/sms-gateway/use-platform',[SmsGatewayController::class, 'usePlatform']);
        Route::delete('/sms-gateway',           [SmsGatewayController::class, 'destroy']);

        // Stores
        Route::get('/stores',                [StoreController::class, 'index']);
        Route::post('/stores',               [StoreController::class, 'store']);
        Route::put('/stores/{id}',           [StoreController::class, 'update']);

        // Store Sub-Users
        Route::get('/store-users',           [StoreUserController::class, 'index']);
        Route::post('/store-users',          [StoreUserController::class, 'store']);
        Route::put('/store-users/{id}',      [StoreUserController::class, 'update']);
        Route::delete('/store-users/{id}',   [StoreUserController::class, 'destroy']);

        // Waybill Ranges
        Route::get('/waybill-ranges/couriers', [WaybillRangeController::class, 'couriers']);
        Route::get('/waybill-ranges',          [WaybillRangeController::class, 'index']);
        Route::post('/waybill-ranges',         [WaybillRangeController::class, 'store']);
        Route::put('/waybill-ranges/{id}',     [WaybillRangeController::class, 'update']);
        Route::delete('/waybill-ranges/{id}',  [WaybillRangeController::class, 'destroy']);

        // CX Lookup (customer info for order form sidebar)
        Route::get('/cx/lookup', [CxLookupController::class, 'lookup']);
    });

    // ── Admin Reviews / Complaints ───────────────────────────────
    Route::middleware('admin')->prefix('admin')->group(function () {
        Route::get('/reviews',            [AdminReviewController::class, 'index']);
        Route::get('/reviews/{id}',       [AdminReviewController::class, 'show']);
        Route::patch('/reviews/{id}',     [AdminReviewController::class, 'update']);

        // Broadcast Notifications
        Route::get('/notifications',      [AdminNotificationController::class, 'index']);
        Route::post('/notifications',     [AdminNotificationController::class, 'store']);
        Route::delete('/notifications/{id}', [AdminNotificationController::class, 'destroy']);
    });

    // ── Seller Notifications ─────────────────────────────────────
    Route::middleware('seller')->prefix('seller')->group(function () {
        Route::get('/notifications',              [SellerNotificationController::class, 'index']);
        Route::post('/notifications/{id}/read',   [SellerNotificationController::class, 'markRead']);
        Route::post('/notifications/read-all',    [SellerNotificationController::class, 'markAllRead']);
    });
});
