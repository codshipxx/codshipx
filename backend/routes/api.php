<?php

use App\Http\Controllers\Auth\AuthController;
use App\Http\Controllers\Auth\GoogleAuthController;
use App\Http\Controllers\Auth\FaceAuthController;
use App\Http\Controllers\Seller\OrderController as SellerOrderController;
use App\Http\Controllers\Seller\KycController as SellerKycController;
use App\Http\Controllers\Seller\CreditController as SellerCreditController;
use App\Http\Controllers\Seller\CreditTransferRequestController as SellerCreditTransferRequestController;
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
use App\Http\Controllers\Seller\CompanyProfileController;
use App\Http\Controllers\Admin\CreditPackageController as AdminCreditPackageController;
use App\Http\Controllers\Admin\KycController as AdminKycController;
use App\Http\Controllers\Admin\SellerController as AdminSellerController;
use App\Http\Controllers\Admin\FinanceController as AdminFinanceController;
use App\Http\Controllers\Admin\ReportController as AdminReportController;
use App\Http\Controllers\Admin\SettingsController as AdminSettingsController;
use App\Http\Controllers\Admin\CourierCompanyController as AdminCourierCompanyController;
use App\Http\Controllers\Admin\DirectoryController as AdminDirectoryController;
use App\Http\Controllers\Admin\ReviewController as AdminReviewController;
use App\Http\Controllers\Admin\NotificationController as AdminNotificationController;
use App\Http\Controllers\Admin\SmsGatewayRequestController as AdminSmsGatewayRequestController;
use App\Http\Controllers\Admin\CreditTransferRequestController as AdminCreditTransferRequestController;
use App\Http\Controllers\Admin\AdminUserController;
use App\Http\Controllers\Seller\NotificationController as SellerNotificationController;
use App\Http\Controllers\Public\DirectoryController;
use App\Http\Controllers\Public\CxAuthController;
use App\Http\Controllers\Public\CustomerController;
use App\Http\Controllers\Public\KycMobileCaptureController;
use App\Http\Controllers\KycDocumentController;
use Illuminate\Support\Facades\Route;
use App\Http\Controllers\WebhookController;

// ── Health Check (for Railway / Render) ─────────────────────────
Route::get('/', fn() => response()->json([
    'status' => 'ok',
    'service' => 'DeliverLK API',
    'endpoint' => '/api',
    'timestamp' => now(),
]));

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
    Route::post('/face/challenge',        [FaceAuthController::class, 'challenge']);
    Route::post('/face/login',            [FaceAuthController::class, 'login']);
    Route::post('/face/remote/session',   [FaceAuthController::class, 'createRemoteSession']);
    Route::get('/face/remote/session/{token}', [FaceAuthController::class, 'remoteSessionStatus']);
    Route::post('/face/remote/verify',    [FaceAuthController::class, 'remoteVerify']);
});

// Public seller directory
Route::get('/directory', [DirectoryController::class, 'index']);
Route::get('/directory/{id}', [DirectoryController::class, 'show']);

// Public: top sellers for homepage
Route::get('/public/top-sellers', [CustomerController::class, 'topSellers']);

// Public: homepage dynamic content (featured sellers, testimonials, CMS fields)
Route::get('/public/homepage-content', [CustomerController::class, 'homepageContent']);

// Public: cities list for city→district auto-select
Route::get('/public/cities', [CustomerController::class, 'cities']);

// Public: seller lookup by client_id
Route::get('/public/seller/{clientId}', [CustomerController::class, 'sellerByClientId']);

// Public: seller search by client_id or name
Route::get('/public/sellers/search', [CustomerController::class, 'searchSellers']);

// Public: seller reviews (read)
Route::get('/public/sellers/{sellerId}/reviews', [CustomerController::class, 'sellerReviews']);

// Public: invoice PDF (used by SMS @INVOICE_LINK token)
Route::get('/public/invoice/{orderNumber}', [CustomerController::class, 'invoice']);

// Public: mobile selfie capture via desktop QR flow
Route::get('/public/kyc/mobile-selfie/session/{token}', [KycMobileCaptureController::class, 'session']);
Route::post('/public/kyc/mobile-selfie/submit', [KycMobileCaptureController::class, 'submit']);

// Public: CX OTP + submit review (CX must be verified via OTP)
Route::post('/public/cx/otp/send',    [CustomerController::class, 'sendCxOtp'])->middleware('throttle:5,1');
Route::post('/public/cx/otp/verify',  [CustomerController::class, 'verifyCxOtp'])->middleware('throttle:10,1');
Route::post('/public/cx/profile',     [CustomerController::class, 'updateCxProfile'])->middleware('cx.auth');
Route::post('/public/reviews',        [CustomerController::class, 'submitReview'])->middleware(['cx.auth', 'cx.profile.completed']);
Route::get('/public/cx/asset', [CxAuthController::class, 'asset']);

// Public: Dedicated CX auth/session endpoints (separate from seller auth)
Route::prefix('public/cx/auth')->group(function () {
    Route::post('/google', [CxAuthController::class, 'google']);
    Route::post('/google/send-otp', [CxAuthController::class, 'googleSendOtp'])->middleware('throttle:5,1');
    Route::post('/google/complete', [CxAuthController::class, 'googleComplete'])->middleware('throttle:8,1');

    Route::post('/mobile/send-otp', [CxAuthController::class, 'sendMobileOtp'])->middleware('throttle:5,1');
    Route::post('/mobile/verify', [CxAuthController::class, 'verifyMobileOtp'])->middleware('throttle:10,1');

    Route::post('/login', [CxAuthController::class, 'login'])->middleware('throttle:10,1');
    Route::post('/profile/complete', [CxAuthController::class, 'completeProfile'])->middleware('cx.auth');

    Route::post('/password/send-otp', [CxAuthController::class, 'sendPasswordResetOtp'])->middleware('throttle:5,1');
    Route::post('/password/reset', [CxAuthController::class, 'resetPassword'])->middleware('throttle:8,1');

    Route::post('/email/send-otp', [CxAuthController::class, 'sendEmailOtp'])->middleware(['cx.auth', 'throttle:5,1']);
    Route::post('/email/verify', [CxAuthController::class, 'verifyEmailOtp'])->middleware(['cx.auth', 'throttle:10,1']);

    Route::get('/me', [CxAuthController::class, 'me'])->middleware('cx.auth');
    Route::get('/orders', [CxAuthController::class, 'orders'])->middleware('cx.auth');
    Route::get('/complaints', [CxAuthController::class, 'complaints'])->middleware('cx.auth');
    Route::post('/profile/avatar', [CxAuthController::class, 'uploadAvatar'])->middleware(['cx.auth', 'throttle:10,1']);
    Route::delete('/profile/avatar', [CxAuthController::class, 'deleteAvatar'])->middleware(['cx.auth', 'throttle:20,1']);
    Route::get('/sessions', [CxAuthController::class, 'sessions'])->middleware('cx.auth');
    Route::post('/sessions/revoke-others', [CxAuthController::class, 'revokeOtherSessions'])->middleware(['cx.auth', 'throttle:15,1']);
    Route::delete('/sessions/{sessionId}', [CxAuthController::class, 'revokeSession'])->middleware(['cx.auth', 'throttle:20,1']);
    Route::post('/logout', [CxAuthController::class, 'logout'])->middleware('cx.auth');
});

// ── Authenticated Routes ─────────────────────────────────────────
Route::middleware('auth:sanctum')->group(function () {
    Route::get('/auth/face/status', [FaceAuthController::class, 'status']);
    Route::post('/auth/face/enroll', [FaceAuthController::class, 'enroll']);
    Route::delete('/auth/face/enroll', [FaceAuthController::class, 'remove']);


    Route::post('/auth/logout', [AuthController::class, 'logout']);
    Route::get('/auth/me',      [AuthController::class, 'me']);
    Route::match(['patch', 'put', 'post'], '/auth/theme', [AuthController::class, 'updateTheme']);
    Route::post('/auth/password/set', [AuthController::class, 'setPassword']);
    Route::post('/auth/password/change', [AuthController::class, 'changePassword']);

    // ── Seller Routes ────────────────────────────────────────────
    Route::middleware('seller')->prefix('seller')->group(function () {

        // Orders
        Route::get('/orders',               [SellerOrderController::class, 'index'])->middleware('seller.permission:orders.view');
        Route::post('/orders',              [SellerOrderController::class, 'store'])->middleware('seller.permission:orders.manage');
        Route::get('/orders/stats',         [SellerOrderController::class, 'stats'])->middleware('seller.permission:orders.view|reports.view');
        Route::get('/orders/fardar-stats',  [SellerOrderController::class, 'fardarStats'])->middleware('seller.permission:orders.view|reports.view');
        Route::get('/orders/fardar-mirror', [SellerOrderController::class, 'fardarMirror'])->middleware('seller.permission:orders.view|reports.view');
        Route::get('/orders/fardar-mirror/stats', [SellerOrderController::class, 'fardarMirrorStats'])->middleware('seller.permission:orders.view|reports.view');
        Route::get('/orders/fardar-parity', [SellerOrderController::class, 'fardarParity'])->middleware('seller.permission:orders.view|reports.view');
        Route::get('/orders/fardar-parity/stats', [SellerOrderController::class, 'fardarParityStats'])->middleware('seller.permission:orders.view|reports.view');
        Route::post('/orders/sync-status',  [SellerOrderController::class, 'syncStatus'])->middleware('seller.permission:orders.manage');
        Route::get('/orders/{id}',          [SellerOrderController::class, 'show'])->middleware('seller.permission:orders.view');
        Route::get('/orders/{id}/webhook-events', [SellerOrderController::class, 'webhookEvents'])->middleware('seller.permission:orders.view');
        Route::patch('/orders/{id}/cancel', [SellerOrderController::class, 'cancel'])->middleware('seller.permission:orders.manage');
        Route::delete('/orders/{id}',       [SellerOrderController::class, 'destroy'])->middleware('seller.permission:orders.manage');
        Route::patch('/orders/{id}/status', [SellerOrderController::class, 'updateStatus'])->middleware('seller.permission:orders.manage');
        Route::patch('/orders/{id}',        [SellerOrderController::class, 'updateOrder'])->middleware('seller.permission:orders.manage');
        Route::get('/orders/{id}/waybill',  [SellerOrderController::class, 'downloadWaybill'])->middleware('seller.permission:orders.manage|waybills.print');
        Route::post('/orders/waybills/bulk', [SellerOrderController::class, 'downloadWaybillsBulk'])->middleware('seller.permission:orders.manage|waybills.print');
        Route::post('/orders/dispatch-note/bulk', [SellerOrderController::class, 'downloadDispatchNoteBulk'])->middleware('seller.permission:orders.manage');
        Route::get('/orders/{id}/invoice',  [SellerOrderController::class, 'downloadInvoice'])->middleware('seller.permission:orders.manage');
        Route::post('/orders/invoices/bulk', [SellerOrderController::class, 'downloadInvoicesBulk'])->middleware('seller.permission:orders.manage');
        Route::get('/orders/{id}/notes',    [SellerOrderController::class, 'getNotes'])->middleware('seller.permission:orders.view');
        Route::post('/orders/{id}/notes',   [SellerOrderController::class, 'addNote'])->middleware('seller.permission:orders.manage|notes.manage');
        Route::get('/orders/{id}/remarks',  [SellerOrderController::class, 'remarks'])->middleware('seller.permission:orders.view');

        // Inventory (Products)
        Route::get('/products',         [SellerProductController::class, 'index'])->middleware('seller.permission:inventory.view');
        Route::post('/products',        [SellerProductController::class, 'store'])->middleware('seller.permission:inventory.manage');
        Route::put('/products/{id}',    [SellerProductController::class, 'update'])->middleware('seller.permission:inventory.manage');
        Route::delete('/products/{id}', [SellerProductController::class, 'destroy'])->middleware('seller.permission:inventory.manage');

        // Bulk Orders
        Route::get('/bulk/template',  [BulkOrderController::class, 'template'])->middleware('seller.permission:orders.manage');
        Route::post('/bulk/upload',   [BulkOrderController::class, 'upload'])->middleware('seller.permission:orders.manage');
        Route::post('/bulk/confirm',  [BulkOrderController::class, 'confirm'])->middleware('seller.permission:orders.manage');

        // GRN (also accept /grns alias used by frontend)
        Route::get('/grns',         [GrnController::class, 'index'])->middleware('seller.permission:inventory.manage');
        Route::post('/grns',        [GrnController::class, 'store'])->middleware('seller.permission:inventory.manage');
        Route::delete('/grns/{id}', [GrnController::class, 'destroy'])->middleware('seller.permission:inventory.manage');
        Route::get('/grn',          [GrnController::class, 'index'])->middleware('seller.permission:inventory.manage');
        Route::get('/grn/today',    [GrnController::class, 'today'])->middleware('seller.permission:inventory.manage');
        Route::post('/grn',         [GrnController::class, 'store'])->middleware('seller.permission:inventory.manage');
        Route::delete('/grn/{id}',  [GrnController::class, 'destroy'])->middleware('seller.permission:inventory.manage');

        // Inventory Returns
        Route::get('/inventory-returns',          [InventoryReturnController::class, 'index'])->middleware('seller.permission:inventory.manage');
        Route::post('/inventory-returns/verify',  [InventoryReturnController::class, 'verifyWaybill'])->middleware('seller.permission:inventory.manage');
        Route::post('/inventory-returns',         [InventoryReturnController::class, 'store'])->middleware('seller.permission:inventory.manage');

        // KYC
        Route::get('/kyc',    [SellerKycController::class, 'show'])->middleware('seller.permission:company.manage');
        Route::post('/kyc',   [SellerKycController::class, 'submit'])->middleware('seller.permission:company.manage');
        Route::post('/kyc/selfie-session', [SellerKycController::class, 'createSelfieSession'])->middleware('seller.permission:company.manage');

        // Credits
        Route::get('/credits/transactions',        [SellerCreditController::class, 'transactions'])->middleware('seller.permission:finance.manage');
        Route::get('/credits/packages',            [SellerCreditController::class, 'packages'])->middleware('seller.permission:finance.manage');
        Route::get('/credits/batches',             [SellerCreditController::class, 'batches'])->middleware('seller.permission:finance.manage');
        Route::post('/credits/payment/initiate',   [SellerCreditController::class, 'initiatePayment'])->middleware('seller.permission:finance.manage');
        Route::get('/credits/bank-transfer/request', [SellerCreditTransferRequestController::class, 'latest'])->middleware('seller.permission:finance.manage');
        Route::post('/credits/bank-transfer/request', [SellerCreditTransferRequestController::class, 'submit'])->middleware('seller.permission:finance.manage');

        // ── Finance ──────────────────────────────────────────────────
        // Expenses
        Route::get('/finance/expenses',             [FinanceController::class, 'expensesList'])->middleware('seller.permission:finance.manage');
        Route::post('/finance/expenses',            [FinanceController::class, 'expenseStore'])->middleware('seller.permission:finance.manage');
        Route::put('/finance/expenses/{id}',        [FinanceController::class, 'expenseUpdate'])->middleware('seller.permission:finance.manage');
        Route::delete('/finance/expenses/{id}',     [FinanceController::class, 'expenseDestroy'])->middleware('seller.permission:finance.manage');
        // COD Payments
        Route::get('/finance/cod-received',         [FinanceController::class, 'codReceived'])->middleware('seller.permission:finance.manage');
        Route::get('/finance/cod-pending',          [FinanceController::class, 'codPending'])->middleware('seller.permission:finance.manage');
        Route::patch('/finance/cod/{id}/paid',      [FinanceController::class, 'markCodPaid'])->middleware('seller.permission:finance.manage');
        Route::patch('/finance/cod/{id}/unpaid',    [FinanceController::class, 'markCodUnpaid'])->middleware('seller.permission:finance.manage');
        Route::get('/finance/cod-ledger/ongoing',   [FinanceController::class, 'codLedgerOngoing'])->middleware('seller.permission:finance.manage');
        Route::get('/finance/cod-ledger/received',  [FinanceController::class, 'codLedgerReceived'])->middleware('seller.permission:finance.manage');
        Route::get('/finance/cod-ledger/pending',   [FinanceController::class, 'codLedgerPending'])->middleware('seller.permission:finance.manage');
        Route::get('/finance/cod-ledger/received/invoices', [FinanceController::class, 'codLedgerInvoicesReceived'])->middleware('seller.permission:finance.manage');
        Route::get('/finance/cod-ledger/pending/invoices',  [FinanceController::class, 'codLedgerInvoicesPending'])->middleware('seller.permission:finance.manage');
        Route::get('/finance/cod-ledger/received/invoice-details', [FinanceController::class, 'codLedgerInvoiceDetailsReceived'])->middleware('seller.permission:finance.manage');
        Route::get('/finance/cod-ledger/pending/invoice-details',  [FinanceController::class, 'codLedgerInvoiceDetailsPending'])->middleware('seller.permission:finance.manage');
        Route::post('/finance/cod-ledger/received/invoices/delete', [FinanceController::class, 'codLedgerDeleteInvoicesReceived'])->middleware('seller.permission:finance.manage');
        Route::post('/finance/cod-ledger/pending/invoices/delete',  [FinanceController::class, 'codLedgerDeleteInvoicesPending'])->middleware('seller.permission:finance.manage');
        Route::post('/finance/cod-ledger/ongoing/import',  [FinanceController::class, 'codLedgerImportOngoing'])->middleware('seller.permission:finance.manage');
        Route::post('/finance/cod-ledger/received/import', [FinanceController::class, 'codLedgerImportReceived'])->middleware('seller.permission:finance.manage');
        Route::post('/finance/cod-ledger/pending/import',  [FinanceController::class, 'codLedgerImportPending'])->middleware('seller.permission:finance.manage');
        Route::delete('/finance/cod-ledger/{id}',   [FinanceController::class, 'codLedgerDestroy'])->middleware('seller.permission:finance.manage');
        Route::post('/finance/cod/sync-fardar',     [FinanceController::class, 'syncCodFromFardar'])->middleware('seller.permission:finance.manage');
        // General Payments
        Route::get('/finance/general-payments',        [FinanceController::class, 'generalPaymentsList'])->middleware('seller.permission:finance.manage');
        Route::post('/finance/general-payments',       [FinanceController::class, 'generalPaymentStore'])->middleware('seller.permission:finance.manage');
        Route::delete('/finance/general-payments/{id}',[FinanceController::class, 'generalPaymentDestroy'])->middleware('seller.permission:finance.manage');
        // Marketing Expenses
        Route::get('/finance/marketing',            [FinanceController::class, 'marketingList'])->middleware('seller.permission:finance.manage');
        Route::post('/finance/marketing',           [FinanceController::class, 'marketingStore'])->middleware('seller.permission:finance.manage');
        Route::delete('/finance/marketing/{id}',    [FinanceController::class, 'marketingDestroy'])->middleware('seller.permission:finance.manage');
        // Couriers
        Route::get('/finance/couriers',             [FinanceController::class, 'couriersList'])->middleware('seller.permission:finance.manage');

        // ── Reports ──────────────────────────────────────────────────
        Route::get('/reports/orders',               [ReportController::class, 'orders'])->middleware('seller.permission:reports.view');
        Route::get('/reports/orders/export',        [ReportController::class, 'ordersExport'])->middleware('seller.permission:reports.view');
        Route::get('/reports/inventory',            [ReportController::class, 'inventory'])->middleware('seller.permission:reports.view');
        Route::get('/reports/inventory/export',     [ReportController::class, 'inventoryExport'])->middleware('seller.permission:reports.view');
        Route::get('/reports/delivery',             [ReportController::class, 'delivery'])->middleware('seller.permission:reports.view');
        Route::get('/reports/delivery/export',      [ReportController::class, 'deliveryExport'])->middleware('seller.permission:reports.view');
        Route::get('/reports/grn',                  [ReportController::class, 'grn'])->middleware('seller.permission:reports.view');
        Route::get('/reports/grn/export',           [ReportController::class, 'grnExport'])->middleware('seller.permission:reports.view');
        Route::get('/reports/expenses',             [ReportController::class, 'expenses'])->middleware('seller.permission:reports.view');
        Route::get('/reports/expenses/export',      [ReportController::class, 'expensesExport'])->middleware('seller.permission:reports.view');
        Route::get('/reports/income',               [ReportController::class, 'income'])->middleware('seller.permission:reports.view');
        Route::get('/reports/income/export',        [ReportController::class, 'incomeExport'])->middleware('seller.permission:reports.view');
        Route::get('/reports/customers',            [ReportController::class, 'customers'])->middleware('seller.permission:reports.view');
        Route::get('/reports/customers/export',     [ReportController::class, 'customersExport'])->middleware('seller.permission:reports.view');
        Route::get('/reports/profit-loss',          [ReportController::class, 'profitLoss'])->middleware('seller.permission:reports.view');
        Route::get('/reports/item-profit-loss',     [ReportController::class, 'itemProfitLoss'])->middleware('seller.permission:reports.view');
        Route::get('/reports/item-profit-loss/export', [ReportController::class, 'itemProfitLossExport'])->middleware('seller.permission:reports.view');
    });

    // ── Admin Routes ─────────────────────────────────────────────
    Route::middleware('admin')->prefix('admin')->group(function () {

        // Dashboard
        Route::get('/dashboard', [AdminSellerController::class, 'dashboard'])->middleware('admin.permission:dashboard.view');

        // Sellers
        Route::get('/sellers',                          [AdminSellerController::class, 'index'])->middleware('admin.permission:sellers.view');
        Route::get('/sellers/{id}',                     [AdminSellerController::class, 'show'])->middleware('admin.permission:sellers.view');
        Route::post('/sellers/{id}/credits',            [AdminSellerController::class, 'assignCredits'])->middleware('admin.permission:finance.manage|credits.manage');
        Route::patch('/sellers/{id}/status',            [AdminSellerController::class, 'updateStatus'])->middleware('admin.permission:sellers.manage');

        // KYC
        Route::get('/kyc',                              [AdminKycController::class, 'index'])->middleware('admin.permission:kyc.review');
        Route::post('/kyc/{id}/approve',                [AdminKycController::class, 'approve'])->middleware('admin.permission:kyc.review');
        Route::patch('/kyc/{id}/courier-account',       [AdminKycController::class, 'updateCourierAccount'])->middleware('admin.permission:kyc.review');
        Route::post('/kyc/{id}/reject',                 [AdminKycController::class, 'reject'])->middleware('admin.permission:kyc.review');
        Route::post('/kyc/{id}/move-pending',           [AdminKycController::class, 'moveToPending'])->middleware('admin.permission:kyc.review');

        // Orders
        Route::get('/orders',                 [\App\Http\Controllers\Admin\OrderController::class, 'index'])->middleware('admin.permission:orders.view');
        Route::get('/orders/{id}',            [\App\Http\Controllers\Admin\OrderController::class, 'show'])->middleware('admin.permission:orders.view');
        Route::get('/orders/{id}/webhook-events', [\App\Http\Controllers\Admin\OrderController::class, 'webhookEvents'])->middleware('admin.permission:orders.view');
        Route::get('/orders/{id}/waybill',    [\App\Http\Controllers\Admin\OrderController::class, 'downloadWaybill'])->middleware('admin.permission:orders.view');
        Route::patch('/orders/{id}/status',   [\App\Http\Controllers\Admin\OrderController::class, 'updateStatus'])->middleware('admin.permission:orders.manage');
        Route::post('/orders/{id}/fake',      [\App\Http\Controllers\Admin\OrderController::class, 'markFake'])->middleware('admin.permission:orders.manage');

        // Admin Reports
        Route::get('/reports/orders',         [AdminReportController::class, 'orders'])->middleware('admin.permission:reports.view');
        Route::get('/reports/orders/export',  [AdminReportController::class, 'ordersExport'])->middleware('admin.permission:reports.view');
        Route::get('/reports/sellers',        [AdminReportController::class, 'sellers'])->middleware('admin.permission:reports.view');
        Route::get('/reports/sellers/export', [AdminReportController::class, 'sellersExport'])->middleware('admin.permission:reports.view');
        Route::get('/reports/cod-summary',    [AdminReportController::class, 'codSummary'])->middleware('admin.permission:reports.view');
        Route::get('/reports/revenue',        [AdminReportController::class, 'revenue'])->middleware('admin.permission:reports.view');
        Route::get('/reports/credits',        [AdminReportController::class, 'credits'])->middleware('admin.permission:reports.view');

        // Finance (COD ledger)
        Route::get('/finance/dashboard',             [AdminFinanceController::class, 'dashboard'])->middleware('admin.permission:finance.view');
        Route::get('/finance/cod-received',          [AdminFinanceController::class, 'codReceived'])->middleware('admin.permission:finance.view');
        Route::get('/finance/cod-pending',           [AdminFinanceController::class, 'codPending'])->middleware('admin.permission:finance.view');
        Route::post('/finance/cod-received/import',  [AdminFinanceController::class, 'importReceived'])->middleware('admin.permission:finance.manage');
        Route::post('/finance/cod-pending/import',   [AdminFinanceController::class, 'importPending'])->middleware('admin.permission:finance.manage');
        Route::delete('/finance/cod/{id}',           [AdminFinanceController::class, 'destroy'])->middleware('admin.permission:finance.manage');

        // Settings
        Route::get('/settings',               [AdminSettingsController::class, 'index'])->middleware('admin.permission:settings.manage');
        Route::put('/settings',               [AdminSettingsController::class, 'update'])->middleware('admin.permission:settings.manage');
        Route::post('/settings/reset',        [AdminSettingsController::class, 'resetDefaults'])->middleware('admin.permission:settings.manage');
        Route::get('/courier-companies',      [AdminCourierCompanyController::class, 'index'])->middleware('admin.permission:settings.manage');
        Route::post('/courier-companies',     [AdminCourierCompanyController::class, 'store'])->middleware('admin.permission:settings.manage');
        Route::put('/courier-companies/{id}', [AdminCourierCompanyController::class, 'update'])->middleware('admin.permission:settings.manage');
        Route::delete('/courier-companies/{id}', [AdminCourierCompanyController::class, 'destroy'])->middleware('admin.permission:settings.manage');

        // Admin User & Role Management (Super Admin only)
        Route::get('/admin-roles',                    [AdminUserController::class, 'roles'])->middleware('admin.permission:admin_users.manage');
        Route::get('/seller-roles',                   [AdminUserController::class, 'sellerRoles'])->middleware('admin.permission:admin_users.manage');
        Route::get('/admin-users',                    [AdminUserController::class, 'index'])->middleware('admin.permission:admin_users.manage');
        Route::post('/admin-users',                   [AdminUserController::class, 'store'])->middleware('admin.permission:admin_users.manage');
        Route::patch('/admin-users/{id}',             [AdminUserController::class, 'update'])->middleware('admin.permission:admin_users.manage');
        Route::post('/admin-users/{id}/reset-password', [AdminUserController::class, 'resetPassword'])->middleware('admin.permission:admin_users.manage');

        // Credit Packages — settings route MUST come before {id} to avoid conflict
        Route::get('/credit-packages',                  [AdminCreditPackageController::class, 'index'])->middleware('admin.permission:pricing.manage');
        Route::post('/credit-packages',                 [AdminCreditPackageController::class, 'store'])->middleware('admin.permission:pricing.manage');
        Route::put('/credit-packages/settings/save',    [AdminCreditPackageController::class, 'updateSettings'])->middleware('admin.permission:pricing.manage');
        Route::put('/credit-packages/{id}',             [AdminCreditPackageController::class, 'update'])->middleware('admin.permission:pricing.manage');
        Route::delete('/credit-packages/{id}',          [AdminCreditPackageController::class, 'destroy'])->middleware('admin.permission:pricing.manage');

        // Directory Management
        Route::get('/directory',                       [AdminDirectoryController::class, 'index'])->middleware('admin.permission:sellers.view');
        Route::post('/directory/{userId}/add',         [AdminDirectoryController::class, 'add'])->middleware('admin.permission:sellers.manage');
        Route::patch('/directory/{userId}/toggle',     [AdminDirectoryController::class, 'toggle'])->middleware('admin.permission:sellers.manage');
        Route::put('/directory/{userId}',              [AdminDirectoryController::class, 'update'])->middleware('admin.permission:sellers.manage');
        Route::delete('/directory/{userId}',           [AdminDirectoryController::class, 'remove'])->middleware('admin.permission:sellers.manage');
    });

    // ── Seller CRM / Company routes ──────────────────────────────
    Route::middleware('seller')->prefix('seller')->group(function () {

        // Contacts
        Route::get('/contacts',              [ContactController::class, 'index'])->middleware('seller.permission:contacts.manage');
        Route::post('/contacts',             [ContactController::class, 'store'])->middleware('seller.permission:contacts.manage');
        Route::put('/contacts/{id}',         [ContactController::class, 'update'])->middleware('seller.permission:contacts.manage');
        Route::delete('/contacts/{id}',      [ContactController::class, 'destroy'])->middleware('seller.permission:contacts.manage');

        // Notes
        Route::get('/notes',                 [NoteController::class, 'index'])->middleware('seller.permission:notes.manage');
        Route::post('/notes',                [NoteController::class, 'store'])->middleware('seller.permission:notes.manage');
        Route::put('/notes/{id}',            [NoteController::class, 'update'])->middleware('seller.permission:notes.manage');
        Route::delete('/notes/{id}',         [NoteController::class, 'destroy'])->middleware('seller.permission:notes.manage');

        // SMS Configurations
        Route::get('/sms-config/status-codes', [SmsConfigController::class, 'statusCodes'])->middleware('seller.permission:company.manage');
        Route::get('/sms-config',              [SmsConfigController::class, 'index'])->middleware('seller.permission:company.manage');
        Route::post('/sms-config',             [SmsConfigController::class, 'store'])->middleware('seller.permission:company.manage');
        Route::put('/sms-config/{id}',         [SmsConfigController::class, 'update'])->middleware('seller.permission:company.manage');
        Route::delete('/sms-config/{id}',      [SmsConfigController::class, 'destroy'])->middleware('seller.permission:company.manage');

        // Seller SMS Gateway (own credentials for CX notifications)
        Route::get('/sms-gateway',              [SmsGatewayController::class, 'show'])->middleware('seller.permission:company.manage');
        Route::post('/sms-gateway',             [SmsGatewayController::class, 'save'])->middleware('seller.permission:company.manage');
        Route::post('/sms-gateway/test',        [SmsGatewayController::class, 'test'])->middleware('seller.permission:company.manage');
        Route::post('/sms-gateway/use-platform',[SmsGatewayController::class, 'usePlatform'])->middleware('seller.permission:company.manage');
        Route::delete('/sms-gateway',           [SmsGatewayController::class, 'destroy'])->middleware('seller.permission:company.manage');
        Route::get('/sms-gateway/request',      [SmsGatewayController::class, 'requestStatus'])->middleware('seller.permission:company.manage');
        Route::post('/sms-gateway/request',     [SmsGatewayController::class, 'submitRequest'])->middleware('seller.permission:company.manage');

        // Company profile
        Route::get('/company/profile',          [CompanyProfileController::class, 'show'])->middleware('seller.permission:company.manage');
        Route::post('/company/profile',         [CompanyProfileController::class, 'update'])->middleware('seller.permission:company.manage');

        // Stores
        Route::get('/stores',                [StoreController::class, 'index'])->middleware('seller.permission:stores.view|company.manage');
        Route::post('/stores',               [StoreController::class, 'store'])->middleware('seller.permission:company.manage');
        Route::put('/stores/{id}',           [StoreController::class, 'update'])->middleware('seller.permission:company.manage');

        // Store Sub-Users
        Route::get('/store-users',           [StoreUserController::class, 'index'])->middleware('seller.permission:company.manage');
        Route::post('/store-users',          [StoreUserController::class, 'store'])->middleware('seller.permission:company.manage');
        Route::put('/store-users/{id}',      [StoreUserController::class, 'update'])->middleware('seller.permission:company.manage');
        Route::delete('/store-users/{id}',   [StoreUserController::class, 'destroy'])->middleware('seller.permission:company.manage');

        // Waybill Ranges
        Route::get('/waybill-ranges/couriers', [WaybillRangeController::class, 'couriers'])->middleware('seller.permission:company.manage|orders.manage|waybills.print');
        Route::get('/waybill-ranges',          [WaybillRangeController::class, 'index'])->middleware('seller.permission:company.manage|orders.manage|waybills.print');
        Route::post('/waybill-ranges',         [WaybillRangeController::class, 'store'])->middleware('seller.permission:company.manage');
        Route::put('/waybill-ranges/{id}',     [WaybillRangeController::class, 'update'])->middleware('seller.permission:company.manage');
        Route::delete('/waybill-ranges/{id}',  [WaybillRangeController::class, 'destroy'])->middleware('seller.permission:company.manage');

        // CX Lookup (customer info for order form sidebar)
        Route::get('/cx/lookup', [CxLookupController::class, 'lookup'])->middleware('seller.permission:orders.manage');
    });

    // ── Admin Reviews / Complaints ───────────────────────────────
    Route::middleware('admin')->prefix('admin')->group(function () {
        Route::get('/reviews',            [AdminReviewController::class, 'index'])->middleware('admin.permission:orders.view|reviews.view');
        Route::get('/reviews/{id}',       [AdminReviewController::class, 'show'])->middleware('admin.permission:orders.view|reviews.view');
        Route::patch('/reviews/{id}',     [AdminReviewController::class, 'update'])->middleware('admin.permission:orders.manage|reviews.manage|disputes.manage');

        // Broadcast Notifications
        Route::get('/notifications',             [AdminNotificationController::class, 'index'])->middleware('admin.permission:notifications.view');
        Route::post('/notifications',            [AdminNotificationController::class, 'store'])->middleware('admin.permission:notifications.view');
        Route::delete('/notifications/{id}',     [AdminNotificationController::class, 'destroy'])->middleware('admin.permission:notifications.view');
        // Admin inbox (notifications sent TO admin, e.g. bank transfer slip submissions)
        Route::get('/notifications/inbox',       [AdminNotificationController::class, 'inbox'])->middleware('admin.permission:notifications.view');
        Route::post('/notifications/read-all',   [AdminNotificationController::class, 'markAllRead'])->middleware('admin.permission:notifications.view');
        Route::post('/notifications/{id}/read',  [AdminNotificationController::class, 'markRead'])->middleware('admin.permission:notifications.view');
        Route::post('/notifications/notify-seller', [AdminNotificationController::class, 'notifySeller'])->middleware('admin.permission:notifications.view');

        // SMS Gateway requests from sellers
        Route::get('/sms-gateway/requests', [AdminSmsGatewayRequestController::class, 'index'])->middleware('admin.permission:sms_requests.view');
        Route::post('/sms-gateway/requests/{id}/approve', [AdminSmsGatewayRequestController::class, 'approve'])->middleware('admin.permission:sms_requests.view');
        Route::post('/sms-gateway/requests/{id}/reject', [AdminSmsGatewayRequestController::class, 'reject'])->middleware('admin.permission:sms_requests.view');

        // Credit bank transfer requests from sellers
        Route::get('/credit-transfer/requests', [AdminCreditTransferRequestController::class, 'index'])->middleware('admin.permission:sms_requests.view|finance.manage|credits.manage');
        Route::get('/credit-transfer/requests/{id}/slip', [AdminCreditTransferRequestController::class, 'slip'])->middleware('admin.permission:sms_requests.view|finance.manage|credits.manage');
        Route::post('/credit-transfer/requests/{id}/approve', [AdminCreditTransferRequestController::class, 'approve'])->middleware('admin.permission:sms_requests.view|finance.manage|credits.manage');
        Route::post('/credit-transfer/requests/{id}/reject', [AdminCreditTransferRequestController::class, 'reject'])->middleware('admin.permission:sms_requests.view|finance.manage|credits.manage');
    });

    // ── Seller Notifications ─────────────────────────────────────
    Route::middleware('seller')->prefix('seller')->group(function () {
        Route::get('/notifications',              [SellerNotificationController::class, 'index'])->middleware('seller.permission:notifications.view');
        Route::post('/notifications/{id}/read',   [SellerNotificationController::class, 'markRead'])->middleware('seller.permission:notifications.view');
        Route::post('/notifications/read-all',    [SellerNotificationController::class, 'markAllRead'])->middleware('seller.permission:notifications.view');
    });
});
