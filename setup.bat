@echo off
echo ===============================================
echo   COD Platform - Windows Setup Script
echo ===============================================
echo.

REM --- Backend Setup ---
echo [1/6] Copying backend .env file...
cd backend
if not exist .env (
    copy .env.example .env
    echo     .env created from .env.example
    echo     IMPORTANT: Edit backend\.env with your DB/SMS/Courier credentials before continuing!
    pause
) else (
    echo     .env already exists, skipping...
)

echo.
echo [2/6] Installing PHP dependencies (Composer)...
call composer install --no-interaction --prefer-dist

echo.
echo [3/6] Generating application key...
call php artisan key:generate

echo.
echo [4/6] Running database migrations...
call php artisan migrate --force

echo.
echo [5/6] Seeding admin user...
call php artisan db:seed --class=AdminSeeder

cd ..

REM --- Frontend Setup ---
echo.
echo [6/6] Installing frontend dependencies (npm)...
cd frontend
if not exist .env (
    copy .env.example .env
    echo     frontend .env created
)
call npm install

cd ..

echo.
echo ===============================================
echo   Setup Complete!
echo ===============================================
echo.
echo   To start all services with Docker:
echo     docker-compose up -d
echo.
echo   Frontend dev server (standalone):
echo     cd frontend ^&^& npm run dev
echo.
echo   Backend standalone (without Docker):
echo     cd backend ^&^& php artisan serve
echo.
echo   Admin credentials:
echo     Mobile: 0711000000
echo     Password: Admin@1234
echo     (Change after first login!)
echo.
pause
