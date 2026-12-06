# Panduan Lengkap Deploy Cahaya Sayur AR di VPS (2 vCPU, RAM 2GB, SSD 50GB)

Panduan ini dirancang untuk sistem operasi **Ubuntu 22.04 LTS / 24.04 LTS** atau **Debian 12**.

---

## 1. Persiapan Awal di VPS (Swap Memory)

Di server dengan RAM 2GB, **sangat wajib** mengaktifkan Swap Memory sebesar 4GB agar server tidak kehabisan memori (_Out-Of-Memory_) saat build Docker:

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

- Lupa password pembeli butuh email: isi `SMTP_HOST`, `SMTP_PORT` (587/STARTTLS), `SMTP_USER`, `SMTP_PASSWORD`,
  `SMTP_FROM`, dan `APP_BASE_URL` (mis. `https://domainanda.com`) di `.env`. Tanpa SMTP, tautan reset tidak terkirim.

**Pembayaran online DOKU (opsional).** Isi `DOKU_CLIENT_ID`, `DOKU_SECRET_KEY` dari DOKU Back Office (Integration > API Keys), dan `DOKU_BASE_URL=https://api.doku.com` untuk produksi (sandbox: `https://api-sandbox.doku.com`). Lalu di Back Office, atur **Notification URL** untuk metode pembayaran yang dipakai ke `https://domainanda.com/api/v1/payments/doku/notify`. Path URL itu ikut menjadi bagian tanda tangan, jadi Nginx harus meneruskan `/api/v1/` apa adanya (sudah begitu di konfigurasi bagian 5). Status "Lunas" hanya berubah lewat notifikasi DOKU yang bertanda tangan sah dan nominalnya sama dengan total pesanan.
Akun admin tidak bisa direset lewat fitur ini (password admin diatur lewat `ADMIN_DEFAULT_PASSWORD`).

- Login admin memakai username + `ADMIN_DEFAULT_PASSWORD` (minimal 12 karakter) + kode autentikator: pakai password
  yang panjang dan acak, dan jangan dipakai di tempat lain.
  Percobaan gagal dibatasi 5 kali per IP + akun (kunci 15 menit).
- **Kode autentikator wajib di production** (backend menolak start bila `ADMIN_TOTP_SECRET` kosong), supaya panel
  admin tidak jatuh hanya karena password bocor:
  buat kunci `head -c 20 /dev/urandom | base32`, isi `ADMIN_TOTP_SECRET` di `.env`, restart backend, lalu tambahkan
  kunci itu di aplikasi autentikator (pilih "masukkan kunci setup", jenis berbasis waktu). Sejak itu login admin
  butuh password + kode 6 digit (kode yang sama tidak bisa dipakai dua kali). Simpan kunci di pengelola password.
  Bila HP hilang: ganti `ADMIN_TOTP_SECRET` di `.env` dan restart.
- Ganti password admin: ubah `ADMIN_DEFAULT_PASSWORD` di `.env` lalu restart backend. Password di database ikut
  diganti dan semua sesi admin lama otomatis keluar.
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

Skrip `scripts/backup-db.sh` membuat dump terkompresi, memeriksa isinya (gagal bila rusak atau tanpa tabel
pesanan), mengenkripsinya dengan [age](https://age-encryption.org), membuang backup lokal lebih tua dari 14 hari,
dan menyalin ke luar VPS bila `BACKUP_REMOTE` diisi.

Enkripsi memakai sepasang kunci: **public key** di VPS (hanya bisa mengunci), **private key** disimpan di luar VPS
(hanya ini yang bisa membuka). Jadi bila VPS atau Google Drive bocor, isi backup tetap tidak terbaca.
Skrip menolak mengirim ke remote tanpa enkripsi. Bila backup gagal di langkah mana pun dan `WA_GATEWAY_URL` +
`OWNER_WA_NUMBER` diisi di `.env`, pemilik dikirimi WhatsApp peringatan (butuh `curl`); detail ada di
`/var/log/cahaya-backup.log`.

Retensi di remote: `daily/` 14 hari (semua backup), `weekly/` 8 minggu (backup hari Minggu),
`monthly/` 12 bulan (backup tanggal 1). Ubah lewat `BACKUP_REMOTE_KEEP_DAILY|WEEKLY|MONTHLY` (mis. `30d`).

```bash
# 1) Buat kunci di LAPTOP (bukan di VPS). Simpan cahaya-backup.key di 2 tempat aman (password manager + flashdisk).
#    Kunci hilang = semua backup tidak bisa dibuka.
age-keygen -o cahaya-backup.key        # mencetak "Public key: age1..."

# 2) Di VPS: pasang age dan rclone, lalu `rclone config` untuk membuat remote (Google Drive, S3, dll.)
sudo apt install -y age rclone

# 3) Pasang jadwal harian jam 02:00 (ganti age1... dengan public key dari langkah 1)
crontab -e
0 2 * * * BACKUP_AGE_RECIPIENT=age1... BACKUP_REMOTE=gdrive:cahaya-backup /opt/cahaya-sayur/scripts/backup-db.sh >> /var/log/cahaya-backup.log 2>&1

# 4) Jalankan sekali sekarang dengan variabel yang sama dan lihat hasilnya
BACKUP_AGE_RECIPIENT=age1... BACKUP_REMOTE=gdrive:cahaya-backup /opt/cahaya-sayur/scripts/backup-db.sh && ls -lh ~/backup
```

Membuka backup butuh private key. Salin `cahaya-backup.key` ke VPS hanya saat restore, lalu hapus lagi
(`shred -u cahaya-backup.key`). Backup dari remote diambil dengan `rclone copy gdrive:cahaya-backup/daily/<berkas> ~/backup/`.

**Uji restore** (lakukan sekali setelah memasang, dan tiap beberapa bulan). Ini memakai database sementara,
jadi data asli tidak tersentuh:

```bash
F=$(ls -t ~/backup/cahaya_*.sql.gz.age | head -1)
docker exec cahaya_sayur_postgres psql -U "$DB_USER" -d postgres -c "CREATE DATABASE restore_test"
age -d -i cahaya-backup.key "$F" | gunzip | docker exec -i cahaya_sayur_postgres psql -U "$DB_USER" -d restore_test -v ON_ERROR_STOP=1 -q
docker exec cahaya_sayur_postgres psql -U "$DB_USER" -d restore_test -c "select count(*) from orders"
docker exec cahaya_sayur_postgres psql -U "$DB_USER" -d postgres -c "DROP DATABASE restore_test"
```

**Restore sungguhan** (menimpa data saat ini; hentikan backend dulu: `docker compose -f docker-compose.prod.yml stop backend`):

```bash
age -d -i cahaya-backup.key ~/backup/cahaya_YYYY-MM-DD_HHMM.sql.gz.age | gunzip | docker exec -i cahaya_sayur_postgres psql -U "$DB_USER" -d "$DB_NAME"
```

Backup lama tanpa enkripsi (`.sql.gz`) dipulihkan seperti dulu: `gunzip -c <berkas> | docker exec -i ...`.

---

## 9. Rotasi Secret

- **JWT_SECRET**: ganti di `.env`, lalu `docker compose -f docker-compose.prod.yml up -d backend`.
  Semua sesi login (admin dan pembeli) otomatis keluar.
- **DB_PASSWORD**: ubah password di Postgres (`ALTER USER ... PASSWORD '...'`) _dan_ di `.env`,
  lalu restart backend.
