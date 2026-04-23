#!/bin/bash
set -e

echo "==============================================="
echo "  COD Platform - Linux/Mac Setup Script"
echo "==============================================="

# --- Backend ---
echo ""
echo "[1/6] Copying backend .env..."
cd backend
if [ ! -f .env ]; then
    cp .env.example .env
    echo "    .env created. Edit backend/.env with your credentials, then re-run."
    exit 1
fi

echo "[2/6] Installing PHP dependencies..."
composer install --no-interaction --prefer-dist

echo "[3/6] Generating app key..."
php artisan key:generate

echo "[4/6] Running migrations..."
php artisan migrate --force

echo "[5/6] Seeding admin user..."
php artisan db:seed --class=AdminSeeder

cd ..

# --- Frontend ---
echo "[6/6] Installing frontend dependencies..."
cd frontend
[ ! -f .env ] && cp .env.example .env
npm install
cd ..

echo ""
echo "==============================================="
echo "  Setup Complete!"
echo "==============================================="
echo ""
echo "  Start with Docker:    docker-compose up -d"
echo "  Frontend dev:         cd frontend && npm run dev"
echo "  Backend standalone:   cd backend && php artisan serve"
echo ""
echo "  Admin login: mobile=0711000000 password=Admin@1234"
echo ""
