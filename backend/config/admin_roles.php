<?php

return [
    'roles' => [
        'super_admin' => 'Super Admin',
        'admin' => 'Admin (Operations)',
        'finance' => 'Finance',
        'sales' => 'Sales',
        'support' => 'Support',
    ],

    // Permissions are additive and intentionally scoped for safe rollout.
    'permissions' => [
        'super_admin' => ['*'],

        'admin' => [
            'dashboard.view',
            'sellers.view',
            'sellers.manage',
            'orders.view',
            'orders.manage',
            'kyc.review',
            'reports.view',
            'notifications.view',
            'notifications.manage',
            'sms_requests.view',
            'reviews.view',
            'reviews.manage',
            'disputes.manage',
            'risk.view',
        ],

        'finance' => [
            'dashboard.view',
            'finance.view',
            'finance.manage',
            'credits.manage',
            'reports.view',
            'refunds.manage',
        ],

        'sales' => [
            'dashboard.view',
            'sellers.view',
            'leads.view',
            'leads.manage',
        ],

        'support' => [
            'dashboard.view',
            'sellers.view',
            'orders.view',
            'notifications.view',
            'reviews.view',
            'disputes.manage',
        ],
    ],

    'profiles' => [
        'admin' => [
            'permissions' => [
                'Approve / reject sellers (KYC)',
                'View all sellers & orders',
                'Manage disputes',
                'Monitor risk alerts',
            ],
            'limitations' => [
                'No pricing control',
                'No financial reports editing',
            ],
        ],
    ],
];
