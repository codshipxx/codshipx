<?php

use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware) {
        // Exclude API routes from CSRF — we use Bearer token auth, not cookies
        $middleware->validateCsrfTokens(except: ['api/*']);

        // Register custom route middleware aliases
        $middleware->alias([
            'admin'            => \App\Http\Middleware\AdminMiddleware::class,
            'admin.permission' => \App\Http\Middleware\AdminPermissionMiddleware::class,
            'cx.auth'          => \App\Http\Middleware\EnsureCxSession::class,
            'cx.profile.completed' => \App\Http\Middleware\EnsureCxProfileCompleted::class,
            'seller'           => \App\Http\Middleware\SellerMiddleware::class,
            'seller.permission'=> \App\Http\Middleware\SellerPermissionMiddleware::class,
        ]);
    })
    ->withExceptions(function (Exceptions $exceptions) {
        //
    })->create();
