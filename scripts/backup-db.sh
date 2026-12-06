#!/usr/bin/env bash
# Backup harian database Postgres (dump + gzip + enkripsi age), buang backup lama, dan salin ke luar VPS
# bila BACKUP_REMOTE diisi, dengan retensi harian/mingguan/bulanan di remote.
#
# Pasang di cron (jalan tiap jam 02:00):
#   crontab -e
#   0 2 * * * /opt/cahaya-sayur/scripts/backup-db.sh >> /var/log/cahaya-backup.log 2>&1
#
# Variabel opsional (env atau di depan perintah cron):
#   ENV_FILE=.env                  berkas .env berisi DB_USER dan DB_NAME
#   BACKUP_DIR=$HOME/backup        folder tujuan
#   BACKUP_KEEP_DAYS=14            hapus backup lokal lebih tua dari ini
#   BACKUP_AGE_RECIPIENT=age1...   public key age; backup dienkripsi dan hanya bisa dibuka dengan private key-nya.
#                                  Wajib bila BACKUP_REMOTE diisi (data pelanggan tidak dikirim keluar VPS tanpa enkripsi).
#   BACKUP_REMOTE=remote:folder    tujuan rclone (Google Drive, S3, dll.) agar ada salinan di luar VPS
#   BACKUP_REMOTE_KEEP_DAILY=14d   retensi remote/daily   (semua backup)
#   BACKUP_REMOTE_KEEP_WEEKLY=56d  retensi remote/weekly  (backup hari Minggu)
#   BACKUP_REMOTE_KEEP_MONTHLY=365d retensi remote/monthly (backup tanggal 1)
#   PG_CONTAINER=cahaya_sayur_postgres
#
# Bila backup gagal di langkah mana pun dan WA_GATEWAY_URL + OWNER_WA_NUMBER ada di .env (atau env), pemilik
# dikirimi WhatsApp peringatan (butuh curl).
set -euo pipefail

cd "$(dirname "$0")/.."
ENV_FILE="${ENV_FILE:-.env}"
DIR="${BACKUP_DIR:-$HOME/backup}"
KEEP_DAYS="${BACKUP_KEEP_DAYS:-14}"
CONTAINER="${PG_CONTAINER:-cahaya_sayur_postgres}"
RECIPIENT="${BACKUP_AGE_RECIPIENT:-}"
REMOTE="${BACKUP_REMOTE:-}"

# Ambil nilai tertentu saja; .env tidak di-source karena nilainya bisa memuat spasi atau karakter khusus.
# Kunci yang tidak ada menghasilkan string kosong (bukan menghentikan skrip lewat set -e).
env_value() { { grep -E "^$1=" "$ENV_FILE" 2>/dev/null || true; } | head -n1 | cut -d= -f2- | tr -d '\r'; }
WA_URL="${WA_GATEWAY_URL:-$(env_value WA_GATEWAY_URL)}"
WA_TOKEN="${WA_GATEWAY_TOKEN:-$(env_value WA_GATEWAY_TOKEN)}"
OWNER="${OWNER_WA_NUMBER:-$(env_value OWNER_WA_NUMBER)}"
OUT=""

# Isi pesan tetap (tanpa keluaran perintah) agar tidak ada data sensitif yang ikut terkirim ke WhatsApp.
notify_failure() {
  [ -n "$WA_URL" ] && [ -n "$OWNER" ] || return 0
  command -v curl >/dev/null || { echo "curl tidak terpasang: peringatan WA tidak terkirim" >&2; return 0; }
  local num msg
  num="$(printf '%s' "$OWNER" | tr -cd '0-9')"
  case "$num" in 0*) num="62${num#0}" ;; esac
  msg="PERINGATAN: backup database Cahaya Sayur GAGAL di server $(hostname | tr -cd 'A-Za-z0-9.-') pada $(date '+%F %H:%M'). Cek /var/log/cahaya-backup.log."
  local auth=()
  [ -n "$WA_TOKEN" ] && auth=(-H "Authorization: $WA_TOKEN")
  curl -sS -m 15 -o /dev/null -X POST "$WA_URL" -H 'Content-Type: application/json' ${auth[@]+"${auth[@]}"} \
    -d "{\"target\":\"$num\",\"phone\":\"$num\",\"message\":\"$msg\"}" ||
    echo "peringatan WA gagal terkirim" >&2
}

on_exit() {
  local rc=$?
  if [ -n "$OUT" ]; then rm -f "$OUT.tmp" "$OUT.age.tmp"; fi
  if [ "$rc" -ne 0 ]; then
    echo "$(date -Is) backup GAGAL (exit $rc)" >&2
    notify_failure
  fi
}
trap on_exit EXIT

if [ -n "$REMOTE" ] && [ -z "$RECIPIENT" ]; then
  echo "BACKUP_REMOTE diisi tanpa BACKUP_AGE_RECIPIENT: backup tidak dikirim keluar VPS tanpa enkripsi" >&2
  exit 1
fi
if [ -n "$RECIPIENT" ]; then
  command -v age >/dev/null || { echo "age tidak terpasang (apt install age)" >&2; exit 1; }
fi

DB_USER="$(env_value DB_USER)"
DB_NAME="$(env_value DB_NAME)"
[ -n "$DB_USER" ] && [ -n "$DB_NAME" ] || { echo "DB_USER/DB_NAME tidak ditemukan di $ENV_FILE" >&2; exit 1; }

mkdir -p "$DIR"
umask 077
OUT="$DIR/cahaya_$(date +%F_%H%M).sql.gz"

docker exec "$CONTAINER" pg_dump -U "$DB_USER" "$DB_NAME" | gzip > "$OUT.tmp"

# Backup yang tidak bisa dibaca atau tanpa tabel pesanan dianggap gagal (jangan menimpa yang baik).
gzip -t "$OUT.tmp"
zcat "$OUT.tmp" | grep -q 'CREATE TABLE public.orders' || { echo "dump tidak memuat tabel orders" >&2; exit 1; }

if [ -n "$RECIPIENT" ]; then
  age -r "$RECIPIENT" -o "$OUT.age.tmp" "$OUT.tmp"
  rm -f "$OUT.tmp"
  OUT="$OUT.age"
  mv "$OUT.tmp" "$OUT"
else
  echo "PERINGATAN: BACKUP_AGE_RECIPIENT kosong, backup lokal tidak dienkripsi" >&2
  mv "$OUT.tmp" "$OUT"
fi
echo "$(date -Is) backup ok: $OUT ($(du -h "$OUT" | cut -f1))"

find "$DIR" -name 'cahaya_*.sql.gz*' ! -name '*.tmp' -mtime +"$KEEP_DAYS" -delete

if [ -n "$REMOTE" ]; then
  rclone copy "$OUT" "$REMOTE/daily"
  [ "$(date +%u)" = 7 ] && rclone copy "$OUT" "$REMOTE/weekly"
  [ "$(date +%d)" = 01 ] && rclone copy "$OUT" "$REMOTE/monthly"
  echo "$(date -Is) disalin ke $REMOTE"

  # Hanya berkas backup ini yang dipangkas; berkas lain di remote tidak disentuh.
  prune() { rclone delete "$REMOTE/$1" --min-age "$2" --include 'cahaya_*.sql.gz*'; }
  prune daily "${BACKUP_REMOTE_KEEP_DAILY:-14d}"
  prune weekly "${BACKUP_REMOTE_KEEP_WEEKLY:-56d}"
  prune monthly "${BACKUP_REMOTE_KEEP_MONTHLY:-365d}"
fi
