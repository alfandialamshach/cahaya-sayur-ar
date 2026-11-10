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
cp .env.local .env
```

Contoh isi `.env` di VPS:
```env
# Database Credentials
DB_USER=cahaya_admin
DB_PASSWORD=GantiPasswordKuatAnda2026!
DB_NAME=cahaya_sayur_db

# Security & App Keys
JWT_SECRET=GantiSecretKeyAcakPanjangMinimal32Karakter!
CORS_ALLOWED_ORIGINS=https://cahayasayur.com,https://www.cahayasayur.com
ADMIN_DEFAULT_USERNAME=admin
ADMIN_DEFAULT_PASSWORD=GantiPasswordAdmin2026!
OWNER_WHATSAPP=081329990699

# Public API URL (Arahkan ke domain/subdomain publik dengan HTTPS)
NEXT_PUBLIC_API_URL=https://cahayasayur.com/api/v1
```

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

