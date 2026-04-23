@echo off
title COD Platform - Start Servers

REM ── Auto-detect PHP path ──────────────────────────────────────────
set PHP_CMD=php
php -r "echo 1;" >nul 2>&1
if errorlevel 1 (
    if exist "C:\xampp\php\php.exe" (
        set PHP_CMD=C:\xampp\php\php.exe
    ) else if exist "C:\xampp8\php\php.exe" (
        set PHP_CMD=C:\xampp8\php\php.exe
    ) else (
        echo  ERROR: PHP not found. Add C:\xampp\php to your PATH.
        pause & exit /b 1
    )
)

echo.
echo ╔══════════════════════════════════════════════════════════╗
echo ║           COD Platform - Starting Servers               ║
echo ╚══════════════════════════════════════════════════════════╝
echo.
echo  [1] Backend API  → http://localhost:8000
echo  [2] Frontend     → http://localhost:5173
echo.
echo  NOTE: The database (cod_platform) will be created
echo        automatically on first backend boot.
echo.
echo  OTP codes appear in: backend\storage\logs\laravel.log
echo  (SMS_DRIVER=log — no real SMS sent)
echo.
echo ─────────────────────────────────────────────────────────
echo  Starting Backend (Laravel)...
start "COD Backend - Laravel" cmd /k "cd /d %~dp0backend && %PHP_CMD% artisan serve --host=127.0.0.1 --port=8000"

timeout /t 2 /nobreak >nul

echo  Starting Frontend (Vite)...
start "COD Frontend - Vite" cmd /k "cd /d %~dp0frontend && npm run dev"

timeout /t 3 /nobreak >nul

echo.
echo ╔══════════════════════════════════════════════════════════╗
echo ║  Both servers are starting in separate windows.         ║
echo ║                                                          ║
echo ║  Open browser: http://localhost:5173                    ║
echo ║                                                          ║
echo ║  Admin login:                                           ║
echo ║    Mobile:   0711000000                                  ║
echo ║    Password: Admin@1234                                  ║
echo ║                                                          ║
echo ║  OTP viewer: backend\storage\logs\laravel.log           ║
echo ╚══════════════════════════════════════════════════════════╝
echo.
pause
