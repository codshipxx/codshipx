<?php
require __DIR__ . '/vendor/autoload.php';
$app = require __DIR__ . '/bootstrap/app.php';
$app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();

App\Models\User::where('role', 'seller')->update([
    'password' => Illuminate\Support\Facades\Hash::make('Seller@1234'),
]);

$user = App\Models\User::where('mobile', '0771234001')->first();

echo json_encode([
    'mobile' => $user?->mobile,
    'role' => $user?->role,
    'status' => $user?->status,
    'passwordMatches' => $user ? Illuminate\Support\Facades\Hash::check('Seller@1234', $user->password) : false,
], JSON_PRETTY_PRINT), PHP_EOL;
