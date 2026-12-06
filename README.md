# Cahaya Sayur AR - Modern E-Commerce Sayur & Sembako Wangon

Aplikasi web e-commerce fresh produce dan kebutuhan pokok lokal untuk wilayah **Wangon, Banyumas, Jawa Tengah**, dibangun menggunakan arsitektur modern **Next.js (Frontend)** dan **Golang + PostgreSQL (Backend)**.

---

## 🏗️ Arsitektur Sistem

```
┌─────────────────────────────────┐        REST API (JSON)       ┌─────────────────────────────────┐
│     Next.js 16 (App Router)     │ ◄──────────────────────────► │       Golang (Gin Framework)    │
│  - React 19                     │   http://localhost:8080/api  │  - GORM                         │
│  - Tailwind CSS v4              │                              │  - JWT Auth                     │
│  - Zustand State                │                              │  - Auto-Migration & Seeder      │
└─────────────────────────────────┘                              └────────────────┬────────────────┘
                                                                                  │ Database Driver
                                                                                  ▼
                                                                 ┌─────────────────────────────────┐
                                                                 │        PostgreSQL 16 DB         │
                                                                 │  - Port 5432                    │
                                                                 │  - Persistent Docker Volume     │
                                                                 └─────────────────────────────────┘
```

---

## 🚀 Cara Menjalankan Project

### 1. Siapkan environment backend

Semua secret wajib diisi; server menolak start bila kosong atau lemah (tidak ada nilai default).

```bash
cd backend
cp .env.example .env     # lalu ganti semua nilai (JWT_SECRET min 32 karakter, ADMIN_DEFAULT_PASSWORD min 12 karakter, dst.)
docker compose up -d --build
```

- **PostgreSQL:** `127.0.0.1:5432`
- **Backend REST API:** `http://localhost:8080`
- **Login admin:** username `ADMIN_DEFAULT_USERNAME` + password `ADMIN_DEFAULT_PASSWORD` (tanpa OTP).

### 2. Jalankan Frontend Next.js

Buka terminal baru di root direktori project:

```bash
echo NEXT_PUBLIC_API_URL=http://localhost:8080/api/v1 > .env.local
npm install
npm run dev
```

Buka browser di **`http://localhost:3000`**.

### 3. Test & Lint

```bash
npm test && npx tsc --noEmit && npx eslint     # frontend
cd backend && go vet ./... && go test ./...    # backend (tes integrasi dilewati tanpa TEST_DATABASE_URL)
# tes integrasi butuh Postgres kosong, mis.: docker run -d --rm -p 55432:5432 -e POSTGRES_PASSWORD=test -e POSTGRES_DB=cs_test postgres:16-alpine
# lalu: TEST_DATABASE_URL="host=127.0.0.1 port=55432 user=postgres password=test dbname=cs_test sslmode=disable" go test ./...
```

CI (GitHub Actions) menjalankan semuanya di `.github/workflows/ci.yml`.

---

## 📁 Struktur Direktori

```
cahaya-sayur-ar/
├── backend/                      # Backend Service (Golang & PostgreSQL)
│   ├── cmd/api/main.go           # Entrypoint & Router Gin
│   ├── internal/                 # Clean Architecture Go
│   │   ├── config/               # Environment & Database config
│   │   ├── database/             # PostgreSQL connection & Auto-Seeder
│   │   ├── handler/              # Controller REST API
│   │   ├── middleware/           # JWT & CORS middleware
│   │   ├── model/                # Struct model entitas GORM
│   │   ├── repository/           # Query database langsung
│   │   └── service/              # Business logic (diskon, ongkir, kalkulasi)
│   ├── seed_data/                # Initial seed JSON
│   ├── docker-compose.yml        # Multi-container orchestration
│   └── Dockerfile                # Multi-stage container build
│
├── src/                          # Frontend Next.js
│   ├── app/                      # Next.js App Router (Pages & Layout)
│   │   ├── admin/                # Admin Management Dashboard
│   │   ├── checkout/             # Checkout pesanan online
│   │   ├── pesanan-hajatan/      # Form pesanan borongan/acara
│   │   ├── produk/               # Katalog & detail produk
│   │   └── keranjang/            # Keranjang belanja & voucher promo
│   ├── components/               # Komponen UI reusable
│   ├── services/                 # API client terpusat (api.ts)
│   ├── store/                    # Zustand client state
│   └── types/                    # TypeScript interfaces
│
├── .env.example                  # Template env produksi (docker-compose.prod.yml)
├── .env.local                    # Env frontend lokal (NEXT_PUBLIC_API_URL, tidak di-commit)
└── README.md
```

---

## 🌟 Fitur Unggulan

1. **Katalog Produk Segar & Varian:** Sayuran, Bumbu Dapur, Kebutuhan Pokok, dan Paket Hemat dengan variasi gramasi (250g, 500g, 1kg).
2. **Kalkulasi Ongkir Otomatis:** Perhitungan ongkir berdasarkan 4 zona jarak dari Wangon Kota + Subsidi Bebas Ongkir Rp 10.000 untuk belanja ≥ Rp 50.000.
3. **Voucher Promo Dinamis:** Kode kupon dengan diskon toko, per kategori, maupun per produk spesifik.
4. **Pesanan Borongan Hajatan:** Form khusus pemesanan sayur partai besar untuk pernikahan/acara syukuran dengan kalkulator otomatis & cetak invoice.
5. **Autentikasi & RBAC (Role-Based Access Control):**
   - **Akun Pembeli (Customer):** Login & Register dengan email / nomor HP + password. Riwayat pesanan privat di `/pesanan-saya`.
   - **Akun Admin:** Portal internal khusus, login dengan username + password kuat (min 12 karakter) dan kode autentikator 6 digit (`ADMIN_TOTP_SECRET`, wajib di production); percobaan gagal dibatasi per IP + akun.
   - **Perlindungan Akses:** Endpoint backend `/api/v1/admin/*` diproteksi ketat dengan `RequireRole("admin")` (memblokir akun pembeli dengan HTTP 403 Forbidden).
6. **Sinkronisasi WhatsApp Otomatis:**
   - Scheduler otomatis jam 12 malam (00:00 WIB) merekap omzet dan status pesanan hari ini langsung ke WhatsApp pemilik toko.
7. **Production Ready untuk VPS:**
   - Konfigurasi `docker-compose.prod.yml` dan Next.js `standalone` siap dideploy di VPS RAM 2GB. Lihat panduan lengkap di [`DEPLOYMENT_VPS.md`](./DEPLOYMENT_VPS.md).
