@echo off
setlocal EnableDelayedExpansion
title COD Platform - XAMPP Setup

echo.
echo ╔══════════════════════════════════════════════════════════╗
echo ║          COD Platform - XAMPP Local Setup               ║
echo ║          Using dummy/mock data — no real APIs           ║
echo ╚══════════════════════════════════════════════════════════╝
echo.

REM ── Auto-detect PHP from XAMPP ────────────────────────────────────
set PHP_CMD=php
php -r "echo 1;" >nul 2>&1
if errorlevel 1 (
    if exist "C:\xampp\php\php.exe" (
        set PHP_CMD=C:\xampp\php\php.exe
        echo  [INFO] Using XAMPP PHP at C:\xampp\php\php.exe
    ) else if exist "C:\xampp8\php\php.exe" (
        set PHP_CMD=C:\xampp8\php\php.exe
        echo  [INFO] Using XAMPP PHP at C:\xampp8\php\php.exe
    ) else (
        echo.
        echo  ERROR: PHP not found. Please add PHP to your PATH.
        echo.
        echo  Quick fix: Add C:\xampp\php to Windows PATH, then rerun.
        echo  Or install PHP: https://www.php.net/downloads
        echo.
        pause & exit /b 1
    )
) else (
    echo  [OK] PHP found in PATH.
)

REM ── Auto-detect MySQL from XAMPP ──────────────────────────────────
set MYSQL_CMD=mysql
mysql -u root -e "SELECT 1;" >nul 2>&1
if errorlevel 1 (
    if exist "C:\xampp\mysql\bin\mysql.exe" (
        set MYSQL_CMD=C:\xampp\mysql\bin\mysql.exe
        echo  [INFO] Using XAMPP MySQL at C:\xampp\mysql\bin\
        PATH=C:\xampp\mysql\bin;%PATH%
    ) else (
        echo.
        echo  ERROR: MySQL not running or not found.
        echo  Please start MySQL from XAMPP Control Panel first.
        echo.
        pause & exit /b 1
    )
)

REM ── Verify MySQL is running ────────────────────────────────────────
%MYSQL_CMD% -u root -e "SELECT 1;" >nul 2>&1
if errorlevel 1 (
    echo.
    echo  ERROR: Cannot connect to MySQL. Please start MySQL in XAMPP.
    echo.
    pause & exit /b 1
)
echo  [OK] MySQL is running.

REM ── Auto-detect Composer ──────────────────────────────────────────
set COMPOSER_CMD=composer
composer --version >nul 2>&1
if errorlevel 1 (
    REM Try common Composer locations
    if exist "C:\ProgramData\ComposerSetup\bin\composer.bat" (
        set COMPOSER_CMD=C:\ProgramData\ComposerSetup\bin\composer.bat
    ) else if exist "%APPDATA%\Composer\vendor\bin\composer.bat" (
        set COMPOSER_CMD=%APPDATA%\Composer\vendor\bin\composer.bat
    ) else (
        echo.
        echo  ERROR: Composer not found. Please install from https://getcomposer.org
        echo.
        pause & exit /b 1
    )
)
echo  [OK] Composer found.

REM ── Backend Setup ─────────────────────────────────────────────────
echo.
echo ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
echo  BACKEND SETUP
echo ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
cd backend

echo [1/4] Installing Composer dependencies...
if not exist vendor (
    call %COMPOSER_CMD% install --no-interaction --prefer-dist --optimize-autoloader
) else (
    echo  [SKIP] vendor/ already exists.
)

echo [2/4] Generating application key...
%PHP_CMD% artisan key:generate --ansi

echo [3/4] Setting up storage symlink...
%PHP_CMD% artisan storage:link --quiet 2>nul
echo  [OK] Storage link ready.

echo [4/4] Clearing caches...
%PHP_CMD% artisan config:clear --quiet
echo  [OK] Done.

cd ..

REM ── Frontend Setup ────────────────────────────────────────────────
echo.
echo ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
echo  FRONTEND SETUP
echo ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
cd frontend

echo [1/1] Installing npm packages...
if not exist node_modules (
    call npm install
) else (
    echo  [SKIP] node_modules already exists.
)

cd ..

REM ── Done ──────────────────────────────────────────────────────────
echo.
echo ╔══════════════════════════════════════════════════════════╗
echo ║                  SETUP COMPLETE!                         ║
echo ╠══════════════════════════════════════════════════════════╣
echo ║                                                          ║
echo ║  DATABASE is auto-created + migrated on first boot.     ║
echo ║                                                          ║
echo ║  Now run:  START.bat                                     ║
echo ║                                                          ║
echo ╚══════════════════════════════════════════════════════════╝
echo.
pause
