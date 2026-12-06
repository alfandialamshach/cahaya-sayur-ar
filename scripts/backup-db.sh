#!/usr/bin/env bash
# Backup harian database Postgres (dump + gzip), buang backup lama, dan salin ke luar VPS bila BACKUP_REMOTE diisi.
#
# Pasang di cron (jalan tiap jam 02:00):
#   crontab -e
#   0 2 * * * /opt/cahaya-sayur/scripts/backup-db.sh >> /var/log/cahaya-backup.log 2>&1
#
# Variabel opsional (env atau di depan perintah cron):
#   ENV_FILE=.env                  berkas .env berisi DB_USER dan DB_NAME
#   BACKUP_DIR=$HOME/backup        folder tujuan
#   BACKUP_KEEP_DAYS=14            hapus backup lebih tua dari ini
#   BACKUP_REMOTE=remote:folder    tujuan rclone (Google Drive, S3, dll.) agar ada salinan di luar VPS
#   PG_CONTAINER=cahaya_sayur_postgres
set -euo pipefail

cd "$(dirname "$0")/.."
ENV_FILE="${ENV_FILE:-.env}"
DIR="${BACKUP_DIR:-$HOME/backup}"
KEEP_DAYS="${BACKUP_KEEP_DAYS:-14}"
CONTAINER="${PG_CONTAINER:-cahaya_sayur_postgres}"

# Ambil dua nilai saja; .env tidak di-source karena nilainya bisa memuat spasi atau karakter khusus.
env_value() { grep -E "^$1=" "$ENV_FILE" | head -n1 | cut -d= -f2- | tr -d '\r'; }
DB_USER="$(env_value DB_USER)"
DB_NAME="$(env_value DB_NAME)"
[ -n "$DB_USER" ] && [ -n "$DB_NAME" ] || { echo "DB_USER/DB_NAME tidak ditemukan di $ENV_FILE" >&2; exit 1; }

mkdir -p "$DIR"
OUT="$DIR/cahaya_$(date +%F_%H%M).sql.gz"
trap 'rm -f "$OUT.tmp"' EXIT

docker exec "$CONTAINER" pg_dump -U "$DB_USER" "$DB_NAME" | gzip > "$OUT.tmp"

# Backup yang tidak bisa dibaca atau tanpa tabel pesanan dianggap gagal (jangan menimpa yang baik).
gzip -t "$OUT.tmp"
zcat "$OUT.tmp" | grep -q 'CREATE TABLE public.orders' || { echo "dump tidak memuat tabel orders" >&2; exit 1; }
mv "$OUT.tmp" "$OUT"
echo "$(date -Is) backup ok: $OUT ($(du -h "$OUT" | cut -f1))"

find "$DIR" -name 'cahaya_*.sql.gz' -mtime +"$KEEP_DAYS" -delete

if [ -n "${BACKUP_REMOTE:-}" ]; then
  rclone copy "$OUT" "$BACKUP_REMOTE"
  echo "$(date -Is) disalin ke $BACKUP_REMOTE"
fi
