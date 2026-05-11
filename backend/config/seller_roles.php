<?php

return [
    'roles' => [
        'seller_admin' => 'Seller Admin',
        'seller_user' => 'Seller User',
        'seller_viewer' => 'Seller Viewer',
    ],

    'permissions' => [
        'seller_admin' => ['*'],

        'seller_user' => [
            'orders.view',
            'orders.manage',
            'waybills.print',
            'orders.track',
            'inventory.view',
        ],

        'seller_viewer' => [
            'orders.view',
            'reports.view',
        ],
    ],

    'profiles' => [
        'seller_admin' => [
            'permissions' => [
                'Manage products (inventory)',
                'Add / manage stock',
                'Create & manage orders',
                'Buy & view credits',
                'Add team members',
                'View reports',
            ],
            'limitations' => [
                'Controlled by credits',
                'Controlled by risk system',
            ],
        ],
        'seller_user' => [
            'permissions' => [
                'Create orders',
                'Print waybills',
                'Track orders',
                'View inventory (limited)',
            ],
            'limitations' => [
                'Cannot manage inventory',
                'Cannot buy credits',
                'Cannot manage users',
            ],
        ],
        'seller_viewer' => [
            'permissions' => [
                'View orders',
                'View reports',
            ],
            'limitations' => [
                'No actions',
            ],
        ],
    ],
];