/** Tanggal & jam pesanan gaya Indonesia, mis. "29 November 2026 pukul 08.30"; teks asli bila tidak valid. */
export function formatOrderDate(value: string | Date): string {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

/** Format angka ke Rupiah tanpa desimal, mis. 15000 -> "Rp 15.000". */
export function formatRupiah(amount = 0): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
}
