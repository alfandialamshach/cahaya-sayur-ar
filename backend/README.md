# Cahaya Sayur AR - Backend Go (Golang) & PostgreSQL

Backend service berbasis **Golang** dan **PostgreSQL** untuk platform e-commerce sayuran & kebutuhan pokok **Cahaya Sayur AR** (Wangon, Banyumas).

---

## 🚀 Fitur Utama
- **Framework:** Gin Web Framework (high performance).
- **Database & ORM:** PostgreSQL 16 + GORM dengan auto-migration tabel otomatis.
- **Auto Seeder:** Otomatis mengisi admin default, kategori, produk dari `products.json`, promo default, mitra, dan pengaturan toko saat pertama kali dijalankan.
- **Autentikasi Aman:** Password hashing menggunakan `bcrypt` dan otorisasi admin berbasis `JWT (JSON Web Token)`.
- **Manajemen Transaksi Terpusat:** Sinkronisasi order checkout & pesanan hajatan secara real-time.
- **Docker Ready:** Dilengkapi `Dockerfile` & `docker-compose.yml` untuk deployment PostgreSQL dan Backend Go dalam 1 klik.

---

## ⚙️ Cara Menjalankan

### Cara 1: Menggunakan Docker Compose (Paling Mudah)
Pastikan Docker Desktop aktif di komputer Anda, lalu buka terminal di folder `backend/`:

```bash
cd backend
docker compose up -d --build
```

Layanan yang akan aktif:
1. **PostgreSQL 16:** `localhost:5432` (User: `cahaya_admin`, DB: `cahaya_sayur_db`)
2. **Backend API (Go):** `http://localhost:8080`

Untuk mematikan container:
```bash
docker compose down
```

---

### Cara 2: Menjalankan Go Secara Lokal (Jika Go Terpasang di OS)
1. Jalankan PostgreSQL (bisa via Docker container PostgreSQL saja):
   ```bash
   docker compose up -d postgres
   ```
2. Salin environment file:
   ```bash
   copy .env.example .env
   ```
3. Unduh dependencies & jalankan server:
   ```bash
   go mod tidy
   go run cmd/api/main.go
   ```

---

## 🔑 Konfigurasi & Kredensial

Tidak ada kredensial default. Salin `.env.example` ke `.env` dan isi semua nilai; backend berhenti
dengan pesan jelas bila ada yang kosong atau `JWT_SECRET` < 32 karakter. Variabel penting:

| Variabel | Fungsi |
|---|---|
| `JWT_SECRET` | Kunci tanda tangan JWT (min 32 karakter acak) |
| `ADMIN_DEFAULT_PASSWORD` | Password akun admin (min 12 karakter; faktor pertama login admin, kedua `ADMIN_TOTP_SECRET`). Setiap start, password di database disamakan dengan nilai ini dan sesi lama dicabut bila berubah |
| `ADMIN_TOTP_SECRET` | Kunci base32 untuk kode autentikator admin (wajib di production, server menolak start bila kosong; boleh kosong hanya bila `APP_ENV=development`). Kode dipakai sekali per 30 detik |
| `DOKU_CLIENT_ID`, `DOKU_SECRET_KEY`, `DOKU_BASE_URL` | Pembayaran online DOKU Checkout; kosong = nonaktif. Default `DOKU_BASE_URL` sandbox, produksi `https://api.doku.com` |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM` | Email (STARTTLS, port 587) untuk tautan reset password; kosong = email nonaktif (di `development` tautan dicetak ke log) |
| `APP_BASE_URL` | Alamat situs untuk tautan di email (default: origin pertama `CORS_ALLOWED_ORIGINS`) |
| `WA_GATEWAY_URL`, `WA_GATEWAY_TOKEN` | Gateway pengirim WhatsApp untuk laporan harian, kabar status pesanan ke pembeli, kabar stok tersedia lagi, dan pengingat langganan mingguan (opsional; kosong = tidak ada pesan otomatis, tombol "kabari saya" dan panel langganan disembunyikan) |
| `APP_ENV` | `production` (default: cookie `Secure`, HSTS) atau `development` (hanya mesin lokal) |
| `SENTRY_DSN` | Pelaporan error ke Sentry (opsional, kosong = nonaktif) |
| `CORS_ALLOWED_ORIGINS` | Origin frontend yang diizinkan |
| `TRUSTED_PROXIES` | Proxy tepercaya untuk `X-Forwarded-For` (default: jaringan privat) |

---

## 📡 Daftar Endpoint REST API

### 1. Publik (Client/Frontend)
| Method | Endpoint | Deskripsi |
|---|---|---|
| `GET` | `/health` | Liveness server |
| `GET` | `/ready` | Readiness: 200 bila database terjangkau |
| `POST` | `/api/v1/auth/forgot-password` | Minta tautan reset ke email pembeli (selalu 200; berlaku 30 menit, sekali pakai) |
| `POST` | `/api/v1/auth/reset-password` | Pasang password baru dengan `token` dari email; semua sesi akun dicabut |
| `POST` | `/api/v1/auth/login` | Login pembeli dan admin (email/username/HP + password); percobaan gagal dibatasi per IP + akun |
| `GET` | `/api/v1/products` | Ambil semua produk (filter: `search`, `category`, `sort`) |
| `GET` | `/api/v1/products/:slug` | Ambil detail produk by slug atau ID |
| `POST` | `/api/v1/orders` | Checkout: kirim `productId`/`variantId`/`quantity`/`promoCode`/`shippingZoneId`; server menghitung harga, ongkir, promo, total, dan mengurangi stok |
| `GET` | `/api/v1/orders/:id?whatsapp=` | Lacak pesanan (wajib nomor WhatsApp pemesan) |
| `POST` | `/api/v1/orders/hajatan` | Form pesanan hajatan/acara borongan |
| `GET` | `/api/v1/orders/hajatan/:id?whatsapp=` | Lacak pesanan hajatan (wajib nomor WhatsApp pemesan) |
| `GET` | `/api/v1/promos` | Ambil daftar voucher promo aktif |
| `POST` | `/api/v1/promos/validate` | Validasi & kalkulasi diskon voucher promo |
| `GET` | `/api/v1/partners` | Ambil daftar mitra usaha / pemasok |
| `GET` | `/api/v1/settings/store` | Ambil status toko, pengumuman libur, batas jam pesan, dan tanggal antar paling awal per slot |

### 2. Admin (wajib sesi: cookie `cs_session`, atau header `Authorization: Bearer <token>`)
Request tulis (POST/PUT/PATCH/DELETE) yang memakai cookie wajib menyertakan header `X-Requested-With: XMLHttpRequest` (anti-CSRF).
Skema database dikelola migrasi berversi di `internal/database/migrate.go` (tabel `schema_migrations`, hanya maju;
tambah migrasi baru di akhir daftar, jangan ubah yang sudah dirilis).
| Method | Endpoint | Deskripsi |
|---|---|---|
| `POST` | `/api/v1/admin/products` | Tambah produk baru |
| `PUT` | `/api/v1/admin/products/:id` | Update data produk & stok |
| `DELETE` | `/api/v1/admin/products/:id` | Hapus produk |
| `GET` | `/api/v1/admin/orders` | Ambil semua order (filter: `status`, `search`) |
| `GET` | `/api/v1/admin/orders/stamp` | Cap perubahan pesanan (jumlah + waktu ubah terakhir) untuk polling ringan |
| `PATCH` | `/api/v1/admin/orders/:id/status` | Ubah status order (`PENDING`, `DIPROSES`, `SELESAI`, `DIBATALKAN`) |
| `DELETE` | `/api/v1/admin/orders/:id` | Hapus order |
| `GET` | `/api/v1/admin/orders/hajatan` | Ambil daftar pesanan hajatan |
| `PATCH` | `/api/v1/admin/orders/hajatan/:id/status` | Update status pesanan hajatan |
| `DELETE` | `/api/v1/admin/orders/hajatan/:id` | Hapus pesanan hajatan |
| `POST` | `/api/v1/admin/promos` | Buat voucher promo baru |
| `PUT` | `/api/v1/admin/promos/:id` | Update voucher promo |
| `PATCH` | `/api/v1/admin/promos/:id/toggle` | Aktifkan/nonaktifkan voucher promo |
| `DELETE` | `/api/v1/admin/promos/:id` | Hapus voucher promo |
| `POST` | `/api/v1/admin/partners` | Tambah mitra baru |
| `PUT` | `/api/v1/admin/partners/:id` | Update mitra |
| `DELETE` | `/api/v1/admin/partners/:id` | Hapus mitra |
| `PUT` | `/api/v1/admin/settings/store` | Atur status toko, pesan libur, dan batas jam pesan (`deliveryCutoffs`) |

## Tanggal antar

Admin mengatur batas jam pesan per slot (`subuh`, `pagi`, `sore`) di menu **Batas Jam Pesan**. Contoh nilai:

```json
{ "deliveryCutoffs": { "subuh": { "time": "21:00", "daysBefore": 1 } } }
```

Artinya pesanan untuk tanggal D diterima sampai pukul 21:00 WIB sehari sebelumnya. Server menghitung tanggal saat pesanan dibuat dan menyimpannya di `deliveryDate`. Slot tanpa batas jam, atau toko sedang libur, tidak diberi tanggal.
