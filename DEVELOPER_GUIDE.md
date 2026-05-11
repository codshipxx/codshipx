# CodshipX — Developer Guide / සංවර්ධක මාර්ගෝපදේශය

> **Bilingual:** English + සිංහල | Both languages are provided side-by-side for each section.

---

## Table of Contents / අන්තර්ගත වගුව

1. [Project Overview / ව්‍යාපෘති දළ සටහන](#1-project-overview)
2. [File & Folder Structure / ගොනු සහ ෆෝල්ඩර් ව්‍යුහය](#2-file--folder-structure)
3. [How to Change Colors / වර්ණ වෙනස් කරන්නේ කෙසේද](#3-how-to-change-colors)
4. [How to Change UI Layout / UI රාමුව වෙනස් කරන්නේ කෙසේද](#4-how-to-change-ui-layout)
5. [API Calls — Where They Are / API ඇමතුම් — ඒවා කොහිද](#5-api-calls--where-they-are)
6. [Fardar / Courier Integration / ෆාර්ඩා / කුරියර් ඒකාබද්ධය](#6-fardar--courier-integration)
7. [Authentication Flow / සත්‍යාපන ප්‍රවාහය](#7-authentication-flow)
8. [Adding New Pages / නව පිටු එකතු කිරීම](#8-adding-new-pages)
9. [Theme System / තේමා පද්ධතිය](#9-theme-system)
10. [Build & Deploy / ගොඩනගා යෙදවීම](#10-build--deploy)
11. [Backend Structure / Backend ව්‍යුහය](#11-backend-structure)
12. [Database Migrations / දත්ත සමුදාය](#12-database-migrations)

---

## 1. Project Overview

### English
CodshipX is a Cash-On-Delivery (COD) logistics platform for Sri Lanka. It connects verified sellers with courier services, tracks deliveries, and provides business analytics. The system has three roles:
- **Seller** — creates orders, manages business
- **Admin** — approves sellers, manages system
- **Public** — views the home page, verifies sellers

The tech stack:
- **Frontend**: React 18 + Vite + Tailwind CSS + Redux Toolkit
- **Backend**: Laravel 11 (PHP) + MySQL/TiDB
- **Auth**: Laravel Sanctum (API tokens) + Google OAuth
- **Courier**: Fardar integration via API
- **Hosting**: Vercel (frontend) + Railway/cloud (backend)

### සිංහල
CodshipX යනු ශ්‍රී ලංකාව සඳහා Cash-On-Delivery (COD) ලොජිස්ටික් වේදිකාවකි. එය සත්‍යාපිත විකුණුම්කරුවන් කුරියර් සේවා සමඟ සම්බන්ධ කරයි, බෙදාහැරීම් නිරීක්ෂණය කරයි, සහ ව්‍යාපාර විශ්ලේෂණ සපයයි. පද්ධතියේ භූමිකාවන් තුනක් ඇත:
- **Seller** — ඇණවුම් සාදයි, ව්‍යාපාරය කළමනාකරණය කරයි
- **Admin** — විකුණුම්කරුවන් අනුමත කරයි, පද්ධතිය කළමනාකරණය කරයි
- **Public** — මුල් පිටුව බලයි, විකුණුම්කරුවන් සත්‍යාපනය කරයි

---

## 2. File & Folder Structure

### English

```
codshipX/
├── frontend/                     ← React app (Vite)
│   ├── src/
│   │   ├── App.jsx               ← Root component, all routes defined here
│   │   ├── main.jsx              ← Entry point, Redux Provider, Router
│   │   ├── pages/
│   │   │   ├── public/           ← Public pages (no login needed)
│   │   │   │   ├── Home.jsx      ← Landing page (hero, verify seller, features)
│   │   │   │   ├── Login.jsx     ← Login page
│   │   │   │   ├── Register.jsx  ← Registration page
│   │   │   │   ├── About.jsx     ← About Us page
│   │   │   │   └── Directory.jsx ← Seller directory
│   │   │   ├── seller/           ← Seller dashboard pages (requires login + approval)
│   │   │   │   ├── Dashboard.jsx ← Seller overview/stats
│   │   │   │   ├── Orders.jsx    ← Order list
│   │   │   │   ├── CreateOrder.jsx ← Create new order form
│   │   │   │   ├── EditOrder.jsx ← Edit existing order
│   │   │   │   ├── ViewOrder.jsx ← View single order details
│   │   │   │   ├── NewOrders.jsx, OngoingOrders.jsx, etc. ← Filtered order lists
│   │   │   │   ├── Finance.jsx   ← Finance/billing overview
│   │   │   │   ├── Reports.jsx   ← Delivery reports
│   │   │   │   ├── GRN.jsx       ← Goods Return Notes
│   │   │   │   ├── Contacts.jsx  ← Customer contacts/blacklist
│   │   │   │   ├── Notes.jsx     ← Internal notes
│   │   │   │   ├── MyCompany.jsx ← Company profile settings
│   │   │   │   ├── KYC.jsx       ← KYC document upload
│   │   │   │   ├── Credits.jsx   ← Credit wallet
│   │   │   │   ├── SmsConfiguration.jsx ← SMS settings
│   │   │   │   ├── SmsGateway.jsx       ← SMS gateway config
│   │   │   │   ├── Inventory.jsx, InventoryReturns.jsx ← Inventory
│   │   │   │   ├── BulkOrders.jsx, UploadExcel.jsx ← Bulk operations
│   │   │   │   ├── ExternalOrders.jsx   ← Orders from Fardar/courier
│   │   │   │   └── OrderListByStatus.jsx ← Orders grouped by status
│   │   │   ├── admin/            ← Admin dashboard pages
│   │   │   │   └── (admin pages)
│   │   │   └── auth/             ← Auth pages (Google callback, etc.)
│   │   ├── components/
│   │   │   ├── layout/
│   │   │   │   ├── DashboardLayout.jsx ← Main wrapper for seller/admin pages
│   │   │   │   │                          (header, sidebar, notification bell)
│   │   │   │   └── Sidebar.jsx         ← Navigation sidebar
│   │   │   └── (other shared components)
│   │   ├── hooks/
│   │   │   └── useTheme.js       ← Dark/light mode toggle hook
│   │   ├── store/
│   │   │   ├── index.js          ← Redux store setup
│   │   │   └── slices/
│   │   │       ├── authSlice.js  ← Auth state (user, token, role)
│   │   │       ├── orderSlice.js ← Order state
│   │   │       └── creditSlice.js← Credit wallet state
│   │   ├── services/
│   │   │   └── api.js            ← Axios service wrapper (some pages use this)
│   │   ├── utils/
│   │   │   ├── api.js            ← Main Axios instance (most pages use this)
│   │   │   ├── googleIdentity.js ← Google OAuth helper
│   │   │   └── sriLankanNic.js   ← NIC validation utility
│   │   └── styles/
│   │       └── globals.css       ← Global CSS, Tailwind, theme variables
│   ├── public/                   ← Static assets (images, logos, symbols)
│   │   ├── logo.png
│   │   ├── Gemini_Generated_Image_*.png ← Hero images
│   │   └── Symbols/             ← Icon images used on public pages
│   ├── index.html
│   ├── vite.config.js
│   ├── tailwind.config.js
│   └── package.json
│
├── backend/                      ← Laravel 11 API
│   ├── app/
│   │   ├── Http/
│   │   │   ├── Controllers/
│   │   │   │   ├── Auth/
│   │   │   │   │   ├── AuthController.php       ← Login, register, OTP, password reset
│   │   │   │   │   └── GoogleAuthController.php ← Google OAuth flow
│   │   │   │   ├── SellerController.php         ← Seller profile, KYC, settings
│   │   │   │   ├── OrderController.php          ← Create/update/list orders
│   │   │   │   ├── CourierController.php        ← Fardar API integration
│   │   │   │   ├── AdminController.php          ← Admin seller approval, management
│   │   │   │   ├── NotificationController.php   ← In-app notifications
│   │   │   │   ├── ReportController.php         ← Report generation
│   │   │   │   ├── FinanceController.php        ← Finance/billing
│   │   │   │   └── PublicController.php         ← Public homepage data
│   │   │   └── Middleware/
│   │   │       ├── SellerMiddleware.php  ← Blocks unapproved sellers (returns 403)
│   │   │       └── AdminMiddleware.php   ← Restricts admin-only routes
│   │   ├── Models/
│   │   │   ├── User.php          ← Main user model (seller + admin)
│   │   │   ├── Order.php         ← Order model
│   │   │   ├── CourierAccount.php← Courier account (links seller to Fardar)
│   │   │   └── (other models)
│   │   └── Services/
│   │       └── (business logic services)
│   ├── routes/
│   │   └── api.php               ← ALL API routes defined here
│   ├── database/
│   │   ├── migrations/           ← Database schema changes
│   │   └── seeders/              ← Test data
│   └── config/
│       ├── cod.php               ← COD/business config
│       └── (other configs)
│
├── docker/                       ← Docker config for local dev
├── docker-compose.yml
└── DEVELOPER_GUIDE.md            ← This file
```

### සිංහල

```
codshipX/
├── frontend/                     ← React යෙදුම (Vite)
│   ├── src/
│   │   ├── App.jsx               ← Root component, සියලු routes මෙහි
│   │   ├── main.jsx              ← Entry point, Redux Provider, Router
│   │   ├── pages/
│   │   │   ├── public/           ← Public pages (login අවශ්‍ය නැත)
│   │   │   │   ├── Home.jsx      ← ප්‍රධාන landing page
│   │   │   │   ├── Login.jsx     ← Login page
│   │   │   │   └── Register.jsx  ← Register page
│   │   │   ├── seller/           ← Seller dashboard pages
│   │   │   │   ├── Dashboard.jsx ← Overview/stats
│   │   │   │   ├── Orders.jsx    ← ඇණවුම් ලැයිස්තුව
│   │   │   │   ├── Finance.jsx   ← මූල්‍ය
│   │   │   │   └── ...           ← අනෙකුත් seller pages
│   │   │   └── admin/            ← Admin dashboard pages
│   │   ├── components/layout/
│   │   │   ├── DashboardLayout.jsx ← ප්‍රධාන layout wrapper
│   │   │   └── Sidebar.jsx         ← Navigation sidebar
│   │   ├── hooks/useTheme.js     ← Dark/light mode hook
│   │   ├── store/slices/
│   │   │   ├── authSlice.js      ← Auth state
│   │   │   └── orderSlice.js     ← Order state
│   │   ├── utils/api.js          ← ප්‍රධාන Axios instance
│   │   └── styles/globals.css    ← Global CSS, theme variables
│   └── public/                   ← Static images, logos
│
├── backend/                      ← Laravel 11 API
│   ├── app/Http/Controllers/     ← API Controllers
│   ├── app/Models/               ← Database models
│   ├── routes/api.php            ← සියලු API routes
│   └── database/migrations/      ← Database schema
```

---

## 3. How to Change Colors

### English

All colors are controlled from a single file:

**File:** `frontend/src/styles/globals.css`

#### Dark Mode Colors (default)
```css
:root {
  --color-bg:      #07101f;   /* Page background */
  --color-card:    #0d1830;   /* Card/section background */
  --color-border:  rgba(152,204,64,0.18); /* Border color */
  --color-primary: #98CC40;   /* Main green brand color */
  --text-primary:  #e8f4ff;   /* Main text color */
  --text-secondary: #90aac8;  /* Secondary/subtitle text */
  --text-muted:    #506080;   /* Muted/placeholder text */
}
```

#### Light Mode Colors
```css
html[data-theme="light"] {
  --color-bg:      #f3f6ef;   /* Page background (light green-white) */
  --color-card:    #ffffff;   /* Card background */
  --color-border:  rgba(99,165,31,0.18); /* Border */
  --color-primary: #63a51f;   /* Green (slightly darker for light mode) */
  --text-primary:  #10243f;   /* Dark text */
  --text-secondary: #2f4766;  /* Secondary text */
}
```

#### To change the brand green color:
1. Open `frontend/src/styles/globals.css`
2. Change `--color-primary: #98CC40` in `:root` (dark mode)
3. Change `--color-primary: #63a51f` in `html[data-theme="light"]` (light mode)
4. The green `#63a51f` / `#98CC40` also appears as hardcoded inline styles in some pages — search for `#63a51f` and `#98CC40` across `src/` and update them

#### To change button colors:
- Search for `bg-[#63a51f]` and `style={{ background: '#63a51f' }}` in `src/pages/`
- Replace with your new color hex code

#### Quick search command:
```bash
# Find all hardcoded color uses
grep -r "#63a51f\|#98CC40\|#141840" frontend/src --include="*.jsx" -l
```

### සිංහල

සියලු වර්ණ **එකම ගොනුවකින්** පාලනය කෙරේ:

**ගොනුව:** `frontend/src/styles/globals.css`

#### Dark Mode වර්ණ (default):
```css
:root {
  --color-primary: #98CC40;   /* ප්‍රධාන කොළ brand color */
  --color-bg:      #07101f;   /* Page background */
  --color-card:    #0d1830;   /* Card background */
  --text-primary:  #e8f4ff;   /* ප්‍රධාන text */
  --text-secondary: #90aac8;  /* Secondary text */
}
```

#### Light Mode වර්ණ:
```css
html[data-theme="light"] {
  --color-primary: #63a51f;   /* Light mode හි කොළ */
  --color-bg:      #f3f6ef;   /* Page background */
  --color-card:    #ffffff;   /* Card background */
  --text-primary:  #10243f;   /* Dark text */
}
```

#### Brand කොළ වෙනස් කිරීමට:
1. `frontend/src/styles/globals.css` විවෘත කරන්න
2. `--color-primary` value change කරන්න
3. `src/pages/` හි `#63a51f` search කර replace කරන්න

---

## 4. How to Change UI Layout

### English

#### Hero Section (Home page)
**File:** `frontend/src/pages/public/Home.jsx`

The hero uses a **2-column CSS Grid**:
```jsx
// Change column widths here:
<div className="grid gap-6 lg:grid-cols-[1.05fr_0.95fr] lg:items-stretch">
  {/* Left column — text */}
  {/* Right column — image panel */}
</div>
```

- `lg:grid-cols-[1.05fr_0.95fr]` — left is slightly wider; change ratio as needed
- Remove `lg:grid-cols-[...]` to make it single column (mobile-style)
- The hero card uses negative margins for full-width: `mx-[-0.75rem] md:mx-[-1.5rem] lg:mx-[-2rem]`

#### Trust Cards (hero right panel overlays)
Inside `Home.jsx` — `TrustCard` component:
- Change `progress` prop value (0–100) to adjust the progress bar fill
- Change `icon` prop to use any Lucide icon
- Position is controlled by `absolute right-3 top-3`

#### Dashboard Layout
**File:** `frontend/src/components/layout/DashboardLayout.jsx`
- The sidebar is shown/hidden by `sidebarOpen` state
- Header height: look for `h-16` class on the `<header>` tag
- To change sidebar width: search for `w-64` or `w-72` in `Sidebar.jsx`

#### Sidebar Navigation Items
**File:** `frontend/src/components/layout/Sidebar.jsx`
- Add/remove navigation links by editing the `navItems` or `NAV_ITEMS` array at the top of the file
- Each item has: `{ path, label, icon }`

#### Card / Section Spacing
The `Card` component in `Home.jsx`:
```jsx
function Card({ children, id, className = '' }) {
  return (
    <section id={id} className={`rounded-2xl p-4 shadow-sm md:p-6 ${className}`}
      style={{ border: '1px solid var(--color-border)', background: 'var(--color-card)' }}>
```
- Change `p-4 md:p-6` for padding
- Change `rounded-2xl` for corner radius
- Change `gap` in parent `space-y-4 md:space-y-5` for section spacing

#### Stats Section
In `Home.jsx`, the stats grid:
```jsx
<div className="grid grid-cols-2 md:grid-cols-4 gap-3">
```
- Change `grid-cols-4` to `grid-cols-2` for 2 columns
- Numbers come from `stats` state (calculated from API data)

### සිංහල

#### Hero Section වෙනස් කිරීම
**ගොනුව:** `frontend/src/pages/public/Home.jsx`

Hero section 2-column CSS Grid භාවිතා කරයි:
```jsx
// Column widths වෙනස් කිරීම:
<div className="grid gap-6 lg:grid-cols-[1.05fr_0.95fr]">
  {/* වම් column — text */}
  {/* දකුණු column — image */}
</div>
```

- `1.05fr_0.95fr` — left slightly wider; ratio change කළ හැකිය
- Full-width hero: `mx-[-0.75rem] md:mx-[-1.5rem] lg:mx-[-2rem]`

#### Dashboard Layout වෙනස් කිරීම
**ගොනුව:** `frontend/src/components/layout/DashboardLayout.jsx`
- Sidebar show/hide: `sidebarOpen` state
- Header height: `h-16` class

#### Sidebar Navigation
**ගොනුව:** `frontend/src/components/layout/Sidebar.jsx`
- Navigation items array edit කිරීමෙන් links add/remove කරන්න
- Format: `{ path, label, icon }`

---

## 5. API Calls — Where They Are

### English

#### Main API instance
**File:** `frontend/src/utils/api.js`
- All HTTP calls go through this Axios instance
- Base URL: `VITE_API_URL` env variable, defaults to `/api`
- Auth token is auto-attached from `localStorage.getItem('auth_token')`
- 401 responses auto-redirect to `/login`

```js
// Example usage in any page:
import api from '@/utils/api'
const res = await api.get('/seller/orders')
const res = await api.post('/seller/orders', { ...data })
```

#### API calls by page/feature:

| Page / Feature | API Endpoint | Method |
|---|---|---|
| `Home.jsx` — homepage data | `/api/public/homepage-content` | GET |
| `Home.jsx` — verify seller | `/api/public/seller/:clientId` | GET |
| `Home.jsx` — top sellers fallback | `/api/public/top-sellers` | GET |
| `Login.jsx` | `/api/auth/login` | POST |
| `Register.jsx` | `/api/auth/register` | POST |
| `Register.jsx` — OTP verify | `/api/auth/verify-registration` | POST |
| `GoogleAuthController` | `/api/auth/google/handle` | POST |
| `Dashboard.jsx` — stats | `/api/seller/dashboard` | GET |
| `Orders.jsx` — list | `/api/seller/orders` | GET |
| `CreateOrder.jsx` | `/api/seller/orders` | POST |
| `EditOrder.jsx` | `/api/seller/orders/:id` | PUT |
| `ViewOrder.jsx` | `/api/seller/orders/:id` | GET |
| `Finance.jsx` | `/api/seller/finance` | GET |
| `Reports.jsx` | `/api/seller/reports` | GET |
| `GRN.jsx` | `/api/seller/grn` | GET |
| `Contacts.jsx` | `/api/seller/contacts` | GET/POST |
| `Notes.jsx` | `/api/seller/notes` | GET/POST |
| `MyCompany.jsx` | `/api/seller/profile` | GET/PUT |
| `KYC.jsx` | `/api/seller/kyc` | POST |
| `Credits.jsx` | `/api/seller/credits` | GET |
| `SmsConfiguration.jsx` | `/api/seller/sms-config` | GET/PUT |
| `ExternalOrders.jsx` | `/api/seller/external-orders` | GET |
| `DashboardLayout.jsx` — notifications | `/api/seller/notifications` | GET |
| Admin — seller list | `/api/admin/sellers` | GET |
| Admin — approve seller | `/api/admin/sellers/:id/approve` | POST |

#### Backend route file
**File:** `backend/routes/api.php`
- All API routes are registered here
- Seller routes are under `Route::middleware(['auth:sanctum', 'seller'])` group
- Admin routes are under `Route::middleware(['auth:sanctum', 'admin'])` group

### සිංහල

#### ප්‍රධාන API instance
**ගොනුව:** `frontend/src/utils/api.js`
- HTTP calls සියල්ල මෙම Axios instance හරහා යයි
- Base URL: `VITE_API_URL` env variable (default: `/api`)
- Auth token automatically `localStorage` සිට attach කෙරේ
- 401 response — auto redirect to `/login`

```js
// ඕනෑම page හි usage:
import api from '@/utils/api'
const res = await api.get('/seller/orders')
```

#### API calls ලැයිස්තුව:

| Page | API Endpoint | Method |
|---|---|---|
| Home.jsx — data | `/api/public/homepage-content` | GET |
| Login | `/api/auth/login` | POST |
| Register | `/api/auth/register` | POST |
| Dashboard | `/api/seller/dashboard` | GET |
| Orders | `/api/seller/orders` | GET |
| Notifications | `/api/seller/notifications` | GET |

---

## 6. Fardar / Courier Integration

### English

**Fardar** is the courier service integration that connects CodshipX sellers with physical delivery services.

#### Frontend side — where Fardar appears:
- **`frontend/src/pages/seller/ExternalOrders.jsx`** — Lists orders that come FROM Fardar/courier system
- **`frontend/src/pages/seller/UpdateStatus.jsx`** — Updates order status synced with Fardar
- **`frontend/src/pages/seller/DispatchedOrders.jsx`** — Shows dispatched orders (sent to Fardar)

#### Backend side — Fardar API integration:
- **`backend/app/Http/Controllers/CourierController.php`** — Main controller handling Fardar API calls
- **`backend/app/Models/CourierAccount.php`** — Stores courier account credentials per seller
  - Each seller has a `CourierAccount` linked to their profile
  - Contains: `courier_client_id`, `courier_api_key`, `is_active`
  - A seller is "approved" only when their `CourierAccount.is_active = true`
- **`backend/config/cod.php`** — COD and courier configuration values

#### How orders flow to Fardar:
1. Seller creates order → `POST /api/seller/orders`
2. Backend pushes order to Fardar API
3. Fardar assigns tracking number
4. Order status updates come back via webhook or polling
5. Seller sees delivery status in real-time

#### To update Fardar API credentials:
- Update `backend/.env`:
  ```
  FARDAR_API_URL=https://api.fardar.lk/v1
  FARDAR_API_KEY=your_key_here
  ```

### සිංහල

**Fardar** යනු CodshipX sellers සහ physical delivery services සම්බන්ධ කරන courier service integration එකයි.

#### Frontend — Fardar දිස් වන ස්ථාන:
- **`ExternalOrders.jsx`** — Fardar system සිට ආ orders
- **`UpdateStatus.jsx`** — Fardar සමඟ sync කළ status updates
- **`DispatchedOrders.jsx`** — Fardar වෙත යවන ලද orders

#### Backend — Fardar API integration:
- **`CourierController.php`** — Fardar API calls handle කරන controller
- **`CourierAccount.php`** — Seller per courier credentials store කරයි
  - `courier_client_id`, `courier_api_key`, `is_active` ක්ෂේත්‍ර ඇත
  - Seller approve status `CourierAccount.is_active` මත රඳා පවතී
- **`backend/config/cod.php`** — Courier configuration

#### Order flow Fardar වෙත:
1. Seller ඇණවුමක් සාදයි → `POST /api/seller/orders`
2. Backend Fardar API වෙත order push කරයි
3. Fardar tracking number assign කරයි
4. Status updates webhook/polling හරහා ලැබේ

---

## 7. Authentication Flow

### English

#### Registration (Mobile OTP):
1. User fills form → `POST /api/auth/register` — sends OTP to mobile
2. User enters OTP → `POST /api/auth/verify-registration` — creates account
3. Token returned → stored in `localStorage` as `auth_token`

#### Registration (Google):
1. User clicks "Continue with Google"
2. Google Identity Services popup → returns credential token
3. `POST /api/auth/google/handle` — creates or logs in user
4. If new user → `POST /api/auth/google/complete-registration` — sets mobile

#### Login:
- Mobile OTP or password → `POST /api/auth/login`
- Token stored in `localStorage`
- Redux `authSlice` holds user object

#### Middleware protection:
- `SellerMiddleware` — checks `user.seller_is_approved` flag
- Unapproved sellers get 403 on all `/api/seller/*` routes (except profile/KYC)
- Frontend `DashboardLayout.jsx` checks approval status and shows pending screen

**Files involved:**
- `frontend/src/store/slices/authSlice.js` — stores user, token, role
- `frontend/src/pages/auth/` — auth callback pages
- `backend/app/Http/Controllers/Auth/AuthController.php`
- `backend/app/Http/Controllers/Auth/GoogleAuthController.php`
- `backend/app/Http/Middleware/SellerMiddleware.php`

### සිංහල

#### Registration (Mobile OTP):
1. Form fill → `POST /api/auth/register` — mobile OTP යවයි
2. OTP enter → `POST /api/auth/verify-registration` — account සාදයි
3. Token → `localStorage` හි `auth_token` ලෙස store

#### Google Registration:
1. "Continue with Google" click
2. Google popup → credential token ලැබේ
3. `POST /api/auth/google/handle` — user create/login
4. Mobile number → `POST /api/auth/google/complete-registration`

#### Middleware:
- `SellerMiddleware` — approval check කරයි
- Unapproved sellers → 403 error
- Frontend pending screen show කරයි

---

## 8. Adding New Pages

### English

#### Step 1: Create the page file
```bash
# For a new seller page:
frontend/src/pages/seller/MyNewPage.jsx
```

```jsx
// MyNewPage.jsx template
import { useState, useEffect } from 'react'
import api from '@/utils/api'

export default function MyNewPage() {
  const [data, setData] = useState([])

  useEffect(() => {
    api.get('/seller/my-endpoint').then(res => setData(res.data))
  }, [])

  return (
    <div>
      <h1>My New Page</h1>
      {/* content */}
    </div>
  )
}
```

#### Step 2: Add the route in App.jsx
**File:** `frontend/src/App.jsx`
```jsx
// Find the seller routes section and add:
<Route path="/seller/my-new-page" element={<MyNewPage />} />
```

#### Step 3: Add to Sidebar
**File:** `frontend/src/components/layout/Sidebar.jsx`
```jsx
// Find NAV_ITEMS or navItems array and add:
{ path: '/seller/my-new-page', label: 'My New Page', icon: SomeIcon }
```

#### Step 4: Create backend route (if needed)
**File:** `backend/routes/api.php`
```php
Route::get('/seller/my-endpoint', [MyController::class, 'index']);
```

### සිංහල

#### Step 1: Page file සාදන්න
```bash
frontend/src/pages/seller/MyNewPage.jsx
```

#### Step 2: Route add කරන්න
**ගොනුව:** `frontend/src/App.jsx`
```jsx
<Route path="/seller/my-new-page" element={<MyNewPage />} />
```

#### Step 3: Sidebar link add කරන්න
**ගොනුව:** `frontend/src/components/layout/Sidebar.jsx`
```jsx
{ path: '/seller/my-new-page', label: 'My New Page', icon: SomeIcon }
```

#### Step 4: Backend route (අවශ්‍ය නම්)
**ගොනුව:** `backend/routes/api.php`
```php
Route::get('/seller/my-endpoint', [MyController::class, 'index']);
```

---

## 9. Theme System

### English

#### How it works:
- `useTheme()` hook in `frontend/src/hooks/useTheme.js`
- Applies `data-theme="light"` or `data-theme="dark"` attribute to `<html>` element
- CSS variables in `globals.css` change based on this attribute
- User's preference is saved to backend via `PATCH /api/user/theme`

#### Toggle theme programmatically:
```jsx
import { useTheme } from '@/hooks/useTheme'

function MyComponent() {
  const { theme, toggle } = useTheme()
  const isDark = theme !== 'light'

  return <button onClick={toggle}>{isDark ? 'Light Mode' : 'Dark Mode'}</button>
}
```

#### Adding theme-aware inline styles:
```jsx
// ✅ DO THIS — uses CSS variables (works in both modes)
<div style={{ background: 'var(--color-card)', color: 'var(--text-primary)' }}>

// ❌ AVOID THIS — hardcoded color breaks in light mode
<div style={{ background: '#141840', color: '#ffffff' }}>
```

#### To add a new color that respects theme:
1. Add to `:root { }` in `globals.css` for dark mode
2. Add override to `html[data-theme="light"] { }` for light mode
3. Use `var(--your-new-variable)` in components

### සිංහල

#### Theme system ක්‍රියා කරන ආකාරය:
- `useTheme()` hook: `frontend/src/hooks/useTheme.js`
- `<html>` element හි `data-theme="light"/"dark"` attribute set කරයි
- CSS variables `globals.css` හි attribute අනුව change වේ
- User preference `PATCH /api/user/theme` හරහා save කෙරේ

#### Theme-aware inline styles:
```jsx
// ✅ නිවැරදි ආකාරය — CSS variables භාවිතා කිරීම
<div style={{ background: 'var(--color-card)', color: 'var(--text-primary)' }}>

// ❌ වරදි ආකාරය — hardcoded dark color light mode හි break වේ
<div style={{ background: '#141840' }}>
```

#### නව theme-aware color add කිරීමට:
1. `:root {}` හි dark mode value add
2. `html[data-theme="light"] {}` හි light mode value add
3. Components හි `var(--your-variable)` භාවිතා කිරීම

---

## 10. Build & Deploy

### English

#### Local Development
```bash
# Frontend (from project root):
cd frontend
npm install
npm run dev         # Starts at http://localhost:5173

# Backend (from project root):
cd backend
composer install
cp .env.example .env
php artisan key:generate
php artisan migrate
php artisan serve   # Starts at http://localhost:8000
```

#### Environment Variables

**Frontend** (`frontend/.env`):
```
VITE_API_URL=http://localhost:8000/api      # Backend API URL
VITE_GOOGLE_CLIENT_ID=your-google-client-id # Google OAuth
```

**Backend** (`backend/.env`):
```
APP_URL=http://localhost:8000
DB_CONNECTION=mysql
DB_HOST=127.0.0.1
DB_DATABASE=codshipx
DB_USERNAME=root
DB_PASSWORD=

SANCTUM_STATEFUL_DOMAINS=localhost:5173
FARDAR_API_URL=https://api.fardar.lk/v1
FARDAR_API_KEY=your_key

MAIL_MAILER=smtp
# ... other mail settings
```

#### Production Build
```bash
cd frontend
npm run build       # Creates frontend/dist/ folder
```

#### Deployment

**Frontend → Vercel:**
- Connect GitHub repo to Vercel
- Set root directory: `frontend`
- Build command: `npm run build`
- Output directory: `dist`
- Add env vars in Vercel dashboard

**Backend → Railway / Cloud:**
- `backend/railway.json` — Railway deployment config
- `backend/Dockerfile` — Docker container config
- `backend/hf-start.sh` / `railway-start.sh` — start scripts

#### Using Docker (local):
```bash
docker-compose up   # Starts all services (nginx, php, mysql)
```

### සිංහල

#### Local Development
```bash
# Frontend:
cd frontend
npm install
npm run dev         # http://localhost:5173

# Backend:
cd backend
composer install
cp .env.example .env
php artisan key:generate
php artisan migrate
php artisan serve   # http://localhost:8000
```

#### Production Build
```bash
cd frontend
npm run build       # frontend/dist/ folder සාදයි
```

#### Deploy කිරීම

**Frontend → Vercel:**
- GitHub repo Vercel හා connect කරන්න
- Root directory: `frontend`
- Build command: `npm run build`
- Env vars Vercel dashboard හි add කරන්න

**Backend → Railway:**
- `backend/railway.json` — Railway config
- `backend/Dockerfile` — Docker config

---

## 11. Backend Structure

### English

#### Controller responsibilities:

| Controller | Responsibility |
|---|---|
| `AuthController.php` | Register, login, OTP, password reset |
| `GoogleAuthController.php` | Google OAuth flow, Google registration completion |
| `SellerController.php` | Seller profile, settings, dashboard |
| `OrderController.php` | CRUD for orders, bulk operations |
| `CourierController.php` | Fardar/courier API integration |
| `AdminController.php` | Seller approval, admin management |
| `NotificationController.php` | In-app notifications (seller alerts) |
| `ReportController.php` | Delivery reports, CSV exports |
| `FinanceController.php` | COD payments, billing, credits |
| `PublicController.php` | Homepage data, seller verification (no auth) |

#### Key Models:

| Model | Table | Notes |
|---|---|---|
| `User` | `users` | Seller + Admin (role field), uses SoftDeletes |
| `Order` | `orders` | All order data, Fardar tracking |
| `CourierAccount` | `courier_accounts` | Links seller to Fardar, `is_active` = approval |
| `Notification` | `notifications` | In-app alerts |
| `Credit` | `credits` | Credit wallet transactions |

#### Middleware:

| Middleware | Purpose |
|---|---|
| `SellerMiddleware` | Blocks unapproved sellers (403 with `approval_required: true`) |
| `AdminMiddleware` | Restricts to admin role only |
| `auth:sanctum` | Requires valid API token |

### සිංහල

#### Controllers:

| Controller | කාර්යය |
|---|---|
| `AuthController.php` | Register, login, OTP |
| `GoogleAuthController.php` | Google OAuth |
| `OrderController.php` | Orders CRUD |
| `CourierController.php` | Fardar integration |
| `AdminController.php` | Seller approval |
| `PublicController.php` | Homepage data (login නැතිව) |

#### Models:

| Model | Notes |
|---|---|
| `User` | Seller + Admin, SoftDeletes |
| `Order` | ඇණවුම් data |
| `CourierAccount` | Fardar credentials, `is_active` = approval |

---

## 12. Database Migrations

### English

All database changes are in `backend/database/migrations/`.

#### To run migrations:
```bash
cd backend
php artisan migrate          # Run pending migrations
php artisan migrate:fresh    # Drop all tables and re-run (DANGER — loses data)
php artisan migrate:rollback # Undo last migration
```

#### To create a new migration:
```bash
php artisan make:migration add_field_to_orders_table
```

#### Key tables:

| Table | Description |
|---|---|
| `users` | All users (sellers + admins) |
| `orders` | All COD orders |
| `courier_accounts` | Fardar account per seller |
| `notifications` | In-app notifications |
| `credits` | Credit wallet |
| `kyc_documents` | KYC uploads |

### සිංහල

Database changes `backend/database/migrations/` හි ඇත.

```bash
cd backend
php artisan migrate          # Pending migrations run කිරීම
php artisan migrate:fresh    # සියල්ල drop කර re-run (data නැති වේ!)
php artisan migrate:rollback # Last migration undo කිරීම
```

---

## Quick Reference / ඉක්මන් සඳහනය

| Task / කාර්යය | File / ගොනුව |
|---|---|
| Change brand color / Brand color වෙනස් | `frontend/src/styles/globals.css` |
| Add nav link / Nav link add | `frontend/src/components/layout/Sidebar.jsx` |
| Add new page / නව page | `frontend/src/pages/seller/` + `frontend/src/App.jsx` |
| Change hero layout / Hero layout | `frontend/src/pages/public/Home.jsx` |
| API base URL / API URL | `frontend/.env` → `VITE_API_URL` |
| Backend routes / Backend routes | `backend/routes/api.php` |
| Fardar config / Fardar config | `backend/.env` → `FARDAR_API_KEY` |
| Auth logic / Auth logic | `backend/app/Http/Controllers/Auth/` |
| Seller approval / Seller approval | `backend/app/Http/Middleware/SellerMiddleware.php` |
| Theme toggle / Theme toggle | `frontend/src/hooks/useTheme.js` |
| Build frontend / Frontend build | `cd frontend && npm run build` |
| Run backend / Backend run | `cd backend && php artisan serve` |

---

*Last updated: April 2026 | CodshipX — Captain Ceylon (Pvt) Ltd*  
*සවිස්තරාත්මකව යාවත්කාලීන කරන ලද: අප්‍රේල් 2026 | CodshipX — කැප්ටන් සිලෝන් (ප්‍රයිවට්) ලිමිටඩ්*
