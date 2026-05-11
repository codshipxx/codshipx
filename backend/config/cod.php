<?php

return [
    'otp_expiry_minutes'        => (int) env('OTP_EXPIRY_MINUTES', 10),
    'new_user_free_credits'     => (int) env('NEW_USER_FREE_CREDITS', 5),
    'sms_driver'                => env('SMS_DRIVER', 'log'),
    'textbelt_api_key'          => env('TEXTBELT_API_KEY', 'textbelt'),
    'vonage_api_key'            => env('VONAGE_API_KEY'),
    'vonage_api_secret'         => env('VONAGE_API_SECRET'),
    'vonage_from'               => env('VONAGE_FROM', 'CODSHIPX'),
    'dialog_api_key'            => env('DIALOG_API_KEY'),
    'dialog_sender_id'          => env('DIALOG_SENDER_ID', 'CODSHIPX'),
    'fitsms_api_token'          => env('FITSMS_API_TOKEN'),
    'fitsms_sender_id'          => env('FITSMS_SENDER_ID', 'CODSHIPX'),
    'courier_driver'            => env('COURIER_DRIVER', 'mock'),
    'courier_api_url'           => env('COURIER_API_URL'),
    'courier_api_key'           => env('COURIER_API_KEY'),
    'courier_api_secret'        => env('COURIER_API_SECRET'),
    'courier_webhook_secret'    => env('COURIER_WEBHOOK_SECRET'),
    'courier_webhook_min_event_at' => env('COURIER_WEBHOOK_MIN_EVENT_AT', '2026-04-27 00:00:00'),
    'ui_data_start_default'     => env('UI_DATA_START_DEFAULT', ''),
    'seller_ui_data_start_dates' => (static function () {
        $raw = env('SELLER_UI_DATA_START_DATES', '');
        if (!is_string($raw) || trim($raw) === '') {
            return [];
        }

        $decoded = json_decode($raw, true);
        return is_array($decoded) ? $decoded : [];
    })(),
    'order_status_email_enabled'=> (bool) env('ORDER_STATUS_EMAIL_ENABLED', false),
    'auto_sync_fde_orders'      => (bool) env('AUTO_SYNC_FDE_ORDERS', false),
    'seller_approval_free_credits' => (int) env('SELLER_APPROVAL_FREE_CREDITS', 20),
    'low_credit_threshold'      => (int) env('LOW_CREDIT_THRESHOLD', 10),
    'low_stock_threshold'       => (int) env('LOW_STOCK_THRESHOLD', 10),
    'default_theme'             => env('DEFAULT_THEME', 'dark'),
    'credit_packages'           => [
        [
            'id' => 'pack_50',
            'credits' => 50,
            'price' => 50 * (int) env('CREDIT_PACKAGE_50_PRICE_PER_CREDIT', 50),
            'label' => 'Starter 50',
            'popular' => false,
        ],
        [
            'id' => 'pack_100',
            'credits' => 100,
            'price' => 100 * (int) env('CREDIT_PACKAGE_100_PRICE_PER_CREDIT', 45),
            'label' => 'Growth 100',
            'popular' => true,
        ],
        [
            'id' => 'pack_150',
            'credits' => 150,
            'price' => 150 * (int) env('CREDIT_PACKAGE_150_PRICE_PER_CREDIT', 35),
            'label' => 'Scale 150',
            'popular' => false,
        ],
    ],
    'payhere_merchant_id'       => env('PAYHERE_MERCHANT_ID'),
    'payhere_merchant_secret'   => env('PAYHERE_MERCHANT_SECRET'),
    'payhere_sandbox'           => (bool) env('PAYHERE_SANDBOX', true),
    'score_delivery_weight'     => (int) env('SCORE_DELIVERY_WEIGHT', 40),
    'score_return_weight'       => (int) env('SCORE_RETURN_WEIGHT', 30),
    'score_fake_order_weight'   => (int) env('SCORE_FAKE_ORDER_WEIGHT', 30),
    'suspend_score_threshold'   => (int) env('SUSPEND_SCORE_THRESHOLD', 30),
    'warning_score_threshold'   => (int) env('WARNING_SCORE_THRESHOLD', 60),
    'platform_name'             => env('PLATFORM_NAME', 'DeliverLK'),
    'platform_currency'         => env('PLATFORM_CURRENCY', 'LKR'),
    'frontend_url'              => env('FRONTEND_URL', 'http://localhost:5173'),
    'cx_blacklist_return_count'    => (int) env('CX_BLACKLIST_RETURN_COUNT', 5),
    'free_credit_expiry_days'      => (int) env('FREE_CREDIT_EXPIRY_DAYS', 7),
    'purchased_credit_expiry_days' => (int) env('PURCHASED_CREDIT_EXPIRY_DAYS', 90),
    'cx_credit_limit_increase_pct' => (int) env('CX_CREDIT_LIMIT_INCREASE_PCT', 30),
    'face_login_enabled'           => (bool) env('FACE_LOGIN_ENABLED', true),
    'face_login_threshold'         => (float) env('FACE_LOGIN_THRESHOLD', 0.45),
    'face_login_challenge_ttl_seconds' => (int) env('FACE_LOGIN_CHALLENGE_TTL_SECONDS', 120),
    'face_remote_session_ttl_seconds' => (int) env('FACE_REMOTE_SESSION_TTL_SECONDS', 180),
];
