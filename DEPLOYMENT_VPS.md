# Panduan Lengkap Deploy Cahaya Sayur AR di VPS (2 vCPU, RAM 2GB, SSD 50GB)

Panduan ini dirancang untuk sistem operasi **Ubuntu 22.04 LTS / 24.04 LTS** atau **Debian 12**.

---

## 1. Persiapan Awal di VPS (Swap Memory)

Di server dengan RAM 2GB, **sangat wajib** mengaktifkan Swap Memory sebesar 4GB agar server tidak kehabisan memori (*Out-Of-Memory*) saat build Docker:

```bash
# 1. Update paket server
sudo apt update && sudo apt upgrade -y

# 2. Buat file swap 4GB
sudo fallocate -l 4G /swapfile
sudo chmod 600 /swapfile
sudo mkswap /swapfile
sudo swapon /swapfile

# 3. Buat permanen saat restart server
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab

# 4. Verifikasi status RAM & Swap
free -h
```

---

## 2. Instalasi Docker & Docker Compose

Jalankan skrip instalasi resmi Docker:

```bash
# 1. Install tool pendukung
sudo apt install -y curl git ufw

# 2. Install Docker otomatis
curl -fsSL https://get.docker.com -o get-docker.sh
sudo sh get-docker.sh

# 3. Izinkan user tanpa sudo & aktifkan service
sudo usermod -aG docker $USER
sudo systemctl enable docker
sudo systemctl start docker

# 4. Verifikasi Docker Compose
docker compose version
```

---

## 3. Clone Repository & Konfigurasi Lingkungan (.env)

```bash
# 1. Masuk ke direktori home atau www
cd /var/www || cd ~

# 2. Clone repository proyek Anda
git clone <URL_REPOSITORY_ANDA> cahaya-sayur-ar
cd cahaya-sayur-ar

# 3. Siapkan file environment produksi (.env)
cp .env.example .env
nano .env   # ganti SEMUA nilai placeholder
```

Semua variabel di `.env.example` wajib diisi kecuali yang bertanda opsional. `docker compose` akan
gagal dengan pesan jelas bila ada secret yang kosong, dan backend menolak start bila
`JWT_SECRET` kurang dari 32 karakter. Buat secret acak dengan:

```bash
openssl rand -hex 32   # untuk JWT_SECRET
```

Penting:
- `ADMIN_OTP_PIN` dan `ADMIN_ALLOWED_PHONES` mengatur siapa yang bisa login admin (PIN + OTP WhatsApp).
- Isi `WA_GATEWAY_URL` agar OTP admin terkirim lewat WhatsApp. Di production (`APP_ENV` default
  `production`) permintaan OTP **ditolak** bila gateway kosong; OTP hanya dicetak ke log bila
  `APP_ENV=development`.
- Sesi login memakai cookie `HttpOnly` + `Secure`, jadi situs harus diakses lewat HTTPS dan API harus
  satu domain induk dengan frontend (reverse proxy yang sama). `SENTRY_DSN` opsional untuk pelaporan error.
- Health check: `/health` (hidup) dan `/ready` (database terjangkau).
- `NEXT_PUBLIC_API_URL` di-inline ke aplikasi saat build. Ubah nilainya berarti harus build ulang
  (`docker compose -f docker-compose.prod.yml up -d --build`).
- Port 3000 dan 8080 hanya di-bind ke `127.0.0.1`; akses publik hanya lewat Nginx (bagian 5).

---

## 4. Jalankan Aplikasi dengan Docker Compose

```bash
# Build dan jalankan seluruh container (Postgres, Go Backend, Next.js Frontend)
docker compose -f docker-compose.prod.yml up -d --build

# Periksa status container yang sedang berjalan
docker compose -f docker-compose.prod.yml ps

# Periksa log aktivitas
docker compose -f docker-compose.prod.yml logs -f
```

---

## 5. Konfigurasi Nginx & Domain SSL Gratis (Let's Encrypt)

Pasang Nginx di VPS sebagai Reverse Proxy aman (port 80 & 443):

```bash
sudo apt install -y nginx certbot python3-certbot-nginx
```

Buat konfigurasi Nginx untuk domain Anda:
```bash
sudo nano /etc/nginx/sites-available/cahayasayur
```

Salin konfigurasi berikut (ganti `cahayasayur.com` dengan domain Anda):
```nginx
server {
    listen 80;
    server_name cahayasayur.com www.cahayasayur.com;

    # 1. Routing REST API ke Go Backend (Port 8080)
    location /api/v1/ {
        proxy_pass http://127.0.0.1:8080/api/v1/;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    # 2. Routing Web Store ke Next.js Frontend (Port 3000)
    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

Aktifkan konfigurasi dan minta sertifikat SSL gratis:
```bash
# Aktifkan konfigurasi
sudo ln -s /etc/nginx/sites-available/cahayasayur /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl reload nginx

# Buat SSL HTTPS Otomatis dari Let's Encrypt
sudo certbot --nginx -d cahayasayur.com -d www.cahayasayur.com
```

---

## 6. Konfigurasi Firewall (UFW)

Amankan server dari akses luar yang tidak diinginkan:

```bash
sudo ufw default deny incoming
sudo ufw default allow outgoing
sudo ufw allow ssh
sudo ufw allow http
sudo ufw allow https
sudo ufw enable
```

---

## 7. Pemeliharaan & Update Kode Selanjutnya

Jika Anda melakukan update kode di GitHub / Git:
```bash
cd /var/www/cahaya-sayur-ar
git pull origin main
docker compose -f docker-compose.prod.yml up -d --build
```
Aplikasi akan diperbarui secara otomatis tanpa kehilangan data pesanan atau database PostgreSQL.

---

## 8. Backup Database PostgreSQL

```bash
# Backup harian (jalankan dari cron)
docker exec cahaya_sayur_postgres pg_dump -U "$DB_USER" "$DB_NAME" | gzip > ~/backup/cahaya_$(date +%F).sql.gz

# Restore
gunzip -c ~/backup/cahaya_YYYY-MM-DD.sql.gz | docker exec -i cahaya_sayur_postgres psql -U "$DB_USER" "$DB_NAME"
```

Simpan salinan backup di luar VPS.

---

## 9. Rotasi Secret

- **JWT_SECRET**: ganti di `.env`, lalu `docker compose -f docker-compose.prod.yml up -d backend`.
  Semua sesi login (admin dan pembeli) otomatis keluar.
- **ADMIN_OTP_PIN / ADMIN_ALLOWED_PHONES**: ubah di `.env`, restart backend.
- **DB_PASSWORD**: ubah password di Postgres (`ALTER USER ... PASSWORD '...'`) *dan* di `.env`,
  lalu restart backend.
