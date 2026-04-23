# COD Platform 🚚

A **Cash on Delivery logistics + CRM SaaS platform** for sellers in Sri Lanka.

Built with Laravel 11 (API) + React 18 (SPA) + Docker.

---

## ✨ Features

| Module | Details |
|---|---|
| **Auth** | OTP-verified mobile registration, Sanctum token auth |
| **KYC** | ID + selfie document upload, admin review workflow |
| **Orders** | Create COD orders, automatic credit deduction, status tracking |
| **Credits** | Prepaid credit wallet, credit packages, admin assignment |
| **Waybills** | A6 PDF waybill generation (barryvdh/dompdf) |
| **Courier** | Pluggable drivers: Mock, Presto, Kapruka, Custom API |
| **SMS** | Pluggable drivers: Textbelt (free), Vonage, Dialog LK, Log |
| **Scoring** | Automated seller reputation score (delivery rate, return rate, fake reports) |
| **Badges** | Verified → Trusted → Top Seller → Elite (auto-assigned) |
| **Directory** | Public verified seller listing page |
| **Admin** | Full platform management: sellers, orders, KYC, credits |

---

## 🚀 Quick Start

### Prerequisites
- Docker Desktop
- OR: PHP 8.2 + Composer + MySQL 8 + Redis + Node 18

### With Docker (Recommended)

```bash
# 1. Clone and setup
cp backend/.env.example backend/.env
# Edit backend/.env with your SMS/Courier API keys

# 2. Start all services
docker-compose up -d

# 3. Run migrations + seed admin
docker-compose exec backend php artisan migrate --seed
```

Access:
- Frontend: http://localhost:5173
- Backend API: http://localhost:8000
- phpMyAdmin: http://localhost:8080

### Without Docker (Windows)

```bat
setup.bat
cd frontend && npm run dev
cd backend && php artisan serve
```

---

## 🔑 Default Admin

| Field | Value |
|---|---|
| Mobile | `0711000000` |
| Password | `Admin@1234` |

> ⚠️ Change the password after first login!

---

## ⚙️ Environment Variables

### Backend (`backend/.env`)

```env
# Database
DB_CONNECTION=mysql
DB_HOST=db
DB_DATABASE=cod_platform
DB_USERNAME=root
DB_PASSWORD=your_password

# SMS Provider (textbelt | vonage | dialog | log)
SMS_DRIVER=log

# Courier (mock | presto | kapruka | custom)
COURIER_DRIVER=mock

# Platform
NEW_USER_FREE_CREDITS=5
OTP_EXPIRY_MINUTES=10
FRONTEND_URL=http://localhost:5173
```

### Frontend (`frontend/.env`)

```env
VITE_API_URL=http://localhost:8000/api
VITE_APP_NAME="COD Platform"
```

---

## 📁 Project Structure

```
project/
├── backend/                    # Laravel 11 API
│   ├── app/
│   │   ├── Http/Controllers/
│   │   │   ├── Auth/           # Register, OTP verify, login
│   │   │   ├── Seller/         # Orders, KYC
│   │   │   ├── Admin/          # Sellers, Orders, KYC, Credits
│   │   │   └── Public/         # Directory listing
│   │   ├── Models/             # 10 Eloquent models
│   │   └── Services/           # OTP, Credit, Courier, Scoring
│   ├── database/
│   │   ├── migrations/         # 8 migrations
│   │   └── seeders/            # AdminSeeder
│   └── config/cod.php          # Platform config
│
├── frontend/                   # React 18 + Vite SPA
│   └── src/
│       ├── pages/
│       │   ├── auth/           # Login, Register, OTP
│       │   ├── seller/         # Dashboard, Orders, Credits, KYC
│       │   ├── admin/          # Dashboard, Sellers, Orders, KYC, Credits
│       │   └── public/         # Directory
│       ├── components/         # Sidebar, DashboardLayout, Cards, etc.
│       └── store/              # Redux slices
│
├── docker/                     # Nginx, MySQL init configs
├── docker-compose.yml
├── setup.bat                   # Windows setup
└── setup.sh                    # Linux/Mac setup
```

---

## 🛣️ API Routes

### Public
| Method | URL | Description |
|---|---|---|
| POST | `/api/auth/register` | Register (step 1 — sends OTP) |
| POST | `/api/auth/register/verify` | OTP verify + create account |
| POST | `/api/auth/login` | Login with password |
| GET  | `/api/directory` | Public seller directory |

### Seller (authenticated)
| Method | URL | Description |
|---|---|---|
| GET  | `/api/seller/orders` | List orders |
| POST | `/api/seller/orders` | Create order (-1 credit) |
| GET  | `/api/seller/orders/stats` | Stats summary |
| POST | `/api/seller/orders/{id}/cancel` | Cancel + refund |
| GET  | `/api/seller/kyc` | KYC status |
| POST | `/api/seller/kyc` | Submit KYC documents |

### Admin (authenticated)
| Method | URL | Description |
|---|---|---|
| GET  | `/api/admin/dashboard` | Platform stats |
| GET  | `/api/admin/sellers` | All sellers |
| POST | `/api/admin/sellers/{id}/credits` | Assign credits |
| PATCH| `/api/admin/sellers/{id}/status` | Update seller status |
| GET  | `/api/admin/orders` | All orders |
| PATCH| `/api/admin/orders/{id}/status` | Update order status |
| POST | `/api/admin/orders/{id}/fake` | Report fake |
| GET  | `/api/admin/kyc` | KYC submissions |
| POST | `/api/admin/kyc/{id}/approve` | Approve KYC |
| POST | `/api/admin/kyc/{id}/reject` | Reject with reason |

---

## 🎨 Tech Stack

| Layer | Technology |
|---|---|
| Backend | Laravel 11, PHP 8.2, MySQL 8, Redis |
| Auth | Laravel Sanctum (API tokens) |
| Frontend | React 18, Vite, Tailwind CSS 3.4 |
| Animations | Framer Motion 11 + CSS keyframes |
| State | Redux Toolkit |
| Charts | Recharts |
| Forms | React Hook Form |
| PDF | barryvdh/laravel-dompdf |
| Infrastructure | Docker, Nginx, PHP-FPM |

---

## 📜 License

MIT
