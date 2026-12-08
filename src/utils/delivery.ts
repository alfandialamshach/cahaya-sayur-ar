// Tanggal antar dari server berformat YYYY-MM-DD (tanggal kalender WIB).

/** "2026-12-09" -> "Rab, 9 Des". */
export function formatDeliveryDate(date: string): string {
  return new Intl.DateTimeFormat('id-ID', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).format(
    new Date(`${date}T00:00:00Z`),
  );
}

/** "Hari ini, Sel, 8 Des" / "Besok, Rab, 9 Des" / tanggalnya saja. */
export function relativeDeliveryDate(date: string, now = new Date()): string {
  const days = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' });
  const label = formatDeliveryDate(date);
  if (date === days.format(now)) return `Hari ini, ${label}`;
  if (date === days.format(new Date(now.getTime() + 86_400_000))) return `Besok, ${label}`;
  return label;
}

/** Teks waktu antar untuk nota, pelacakan, dan daftar kurir; pesanan tanpa tanggal tetap apa adanya. */
export function withDeliveryDate(time: string, date?: string): string {
  return date ? `${formatDeliveryDate(date)} · ${time}` : time;
}
