# DeliverLK — Complete Free Hosting Guide
## Step-by-Step: Backend (Railway) + Frontend (Vercel)

---

## PREREQUISITES (all free, no credit card needed)

| Service | What it does | Sign Up |
|---------|-------------|---------|
| GitHub | Host your code | github.com |
| Railway | Host Laravel backend (Docker) | railway.app |
| TiDB Cloud | Free MySQL database | tidbcloud.com |
| Brevo | Free email (300/day) | brevo.com |
| Vercel | Host React frontend | vercel.com |

---

## PART 1 — Push Code to GitHub

### 1.1 — Create .gitignore files

Make sure these are in `.gitignore` (backend):
```
/vendor
/.env
/storage/logs/*
/bootstrap/cache/*
.env.production.template
composer.phar
```

Make sure these are in `.gitignore` (frontend):
```
node_modules/
dist/
.env
.env.production.template
```

### 1.2 — Create GitHub repositories

1. Go to github.com → Sign In → New repository
2. Create **two** repos:
   - `deliverlk-backend` (private)
   - `deliverlk-frontend` (private or public)

### 1.3 — Push backend

Open PowerShell in `C:\Lakmal_code\project__004\backend`:

```powershell
git init
git add .
git commit -m "Initial commit"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/deliverlk-backend.git
git push -u origin main
```

### 1.4 — Push frontend

Open PowerShell in `C:\Lakmal_code\project__004\frontend`:

```powershell
git init
git add .
git commit -m "Initial commit"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/deliverlk-frontend.git
git push -u origin main
```

---

## PART 2 — Set Up Free MySQL Database (TiDB Cloud)

1. Go to https://tidbcloud.com → **Sign Up** (Google/GitHub — no card)
2. Create Organization → Create **Serverless** cluster (free tier)
3. Wait ~30 seconds for cluster to start
4. Click **Connect** → choose **General** → copy:
   - Host: `xxxxx.tidbcloud.com`
   - Port: `4000`
   - User: `xxxxxxxxx.root`
   - Password: (shown once — copy and save!)
5. Note: TiDB is MySQL-compatible, Laravel works perfectly with it

---

## PART 3 — Deploy Backend to Railway

### 3.1 — Create Railway account

1. Go to https://railway.app → **Login with GitHub** (no card needed)
2. You get **$5 free credit** every month (enough for small apps)

### 3.2 — Create new project

1. Click **New Project** → **Deploy from GitHub repo**
2. Select your `deliverlk-backend` repository
3. Railway detects your `Dockerfile` automatically

### 3.3 — Add environment variables

In Railway → your service → **Variables** tab, add ALL of these:

```
APP_NAME=DeliverLK
APP_ENV=production
APP_KEY=base64:YXq5HbuJxyVA4KKoAtydkGiP2HAwKI9TXjcbCikdYhI=
APP_DEBUG=false
APP_URL=https://<your-railway-url>.railway.app   (set after deploy)

DB_CONNECTION=mysql
DB_HOST=<your-tidb-host>.tidbcloud.com
DB_PORT=4000
DB_DATABASE=cod_platform
DB_USERNAME=<your-tidb-username>
DB_PASSWORD=<your-tidb-password>
MYSQL_SSL_ENABLED=true
MYSQL_ATTR_SSL_CA=/etc/ssl/certs/ca-certificates.crt

CACHE_DRIVER=file
QUEUE_CONNECTION=sync
SESSION_DRIVER=file

MAIL_MAILER=smtp
MAIL_HOST=smtp-relay.brevo.com
MAIL_PORT=587
MAIL_USERNAME=<your-brevo-login-email>
MAIL_PASSWORD=<your-brevo-smtp-key>
MAIL_ENCRYPTION=tls
MAIL_FROM_ADDRESS=noreply@deliverlk.com
MAIL_FROM_NAME=DeliverLK

SMS_DRIVER=log
COURIER_DRIVER=mock

FRONTEND_URL=https://<your-vercel-url>.vercel.app   (set after frontend deploy)
SANCTUM_STATEFUL_DOMAINS=<your-vercel-url>.vercel.app
```

### 3.4 — Deploy

1. Railway → **Deploy** (it builds your Dockerfile)
2. Build takes 3–5 minutes
3. When done → **Settings** → **Domains** → generate a Railway domain
4. Copy the URL: `https://deliverlk-backend-xxxx.railway.app`
5. Update `APP_URL` and `FRONTEND_URL` variables with actual URLs

### 3.5 — Verify backend works

Open browser: `https://your-railway-url.railway.app/api/health`

Should return: `{"status":"ok","service":"DeliverLK API"}`

---

## PART 4 — Set Up Free Email (Brevo)

1. Go to https://app.brevo.com → **Sign Up** (email only, no card)
2. Verify your email address
3. Go to **SMTP & API** → **SMTP** tab
4. Click **Generate a new SMTP key**
5. Copy:
   - Host: `smtp-relay.brevo.com`
   - Port: `587`
   - Login: your Brevo account email
   - Password: the SMTP key you just generated
6. Add these to Railway environment variables (already listed above)

---

## PART 5 — Deploy Frontend to Vercel

### 5.1 — Create Vercel account

1. Go to https://vercel.com → **Sign Up with GitHub**
2. Completely free, no credit card ever needed

### 5.2 — Import project

1. Vercel Dashboard → **Add New Project**
2. **Import Git Repository** → Select `deliverlk-frontend`
3. Framework preset: **Vite** (auto-detected)
4. Root directory: leave as `/` (root)

### 5.3 — Add environment variable

In Vercel → **Environment Variables** section (before deploying):
```
VITE_API_URL = https://deliverlk-backend-xxxx.railway.app/api
```

### 5.4 — Deploy

1. Click **Deploy**
2. Build takes ~1 minute
3. You'll get a URL like: `https://deliverlk-frontend.vercel.app`

### 5.5 — Update Railway with frontend URL

Go back to Railway → Variables → update:
```
FRONTEND_URL=https://deliverlk-frontend.vercel.app
SANCTUM_STATEFUL_DOMAINS=deliverlk-frontend.vercel.app
```

Then redeploy Railway (click **Deploy** again).

---

## PART 6 — Test Everything

### Test checklist:

- [ ] `GET https://your-backend.railway.app/api/health` → 200 OK
- [ ] `GET https://your-backend.railway.app/api/directory` → 200 with sellers
- [ ] `POST https://your-backend.railway.app/api/auth/register` → 200 (sends OTP to log)
- [ ] Open `https://your-frontend.vercel.app` → see directory page
- [ ] Login with `0711000000` / `Admin@1234` → admin dashboard
- [ ] Login with `0771234001` / `Demo@1234` → seller dashboard

---

## PART 7 — Custom Domain (Optional, Free via Cloudflare)

1. Register a free domain at https://www.freenom.com (`.tk`, `.ml` etc.) OR buy a cheap `.lk` from Lanka.com (~$5/year)
2. Add domain to Cloudflare (free DNS + CDN)
3. In Vercel → Settings → Domains → add your domain
4. In Railway → Settings → Custom Domain → add your API domain
5. Update all env vars with new domains

---

## QUICK REFERENCE

| What | URL |
|------|-----|
| Backend (Railway) | `https://YOUR.railway.app` |
| Frontend (Vercel) | `https://YOUR.vercel.app` |
| Database (TiDB) | Managed at tidbcloud.com |
| Email (Brevo) | Managed at brevo.com |
| Admin login | mobile: 0711000000 / Admin@1234 |
| Demo seller | mobile: 0771234001 / Demo@1234 |

---

## TROUBLESHOOTING

### "500 Error on Railway"
- Check Railway → Logs tab for PHP errors
- Make sure all env variables are set
- Run: Railway → New → Command → `php artisan config:clear`

### "CORS error in browser"
- Make sure `FRONTEND_URL` in Railway matches exact Vercel URL
- No trailing slash on the URL

### "DB connection refused"
- Check TiDB host/password are correct
- Make sure `MYSQL_SSL_ENABLED=true`
- If the server has no readable CA bundle path, leave `MYSQL_ATTR_SSL_CA` blank and use the latest backend config patch so Laravel still negotiates TLS
- If your host does expose a CA bundle, set `MYSQL_ATTR_SSL_CA` to that path for stricter verification

### "OTP not received"
- OTPs go to Railway logs (SMS_DRIVER=log)
- Railway → Logs → search for "OTP"
- To see in response during dev: check AuthController response

---

*Generated for DeliverLK COD Platform*
