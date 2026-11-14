/** Format angka ke Rupiah tanpa desimal, mis. 15000 -> "Rp 15.000". */
export function formatRupiah(amount = 0): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
}
