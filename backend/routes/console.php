<?php

use App\Services\CreditService;
use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

// Expire overdue free credits daily at midnight
Schedule::call(function () {
    $count = app(CreditService::class)->expireOverdueCredits();
    \Illuminate\Support\Facades\Log::info("Credit expiry: {$count} transactions expired.");
})->dailyAt('00:05')->name('expire-credits')->withoutOverlapping();
