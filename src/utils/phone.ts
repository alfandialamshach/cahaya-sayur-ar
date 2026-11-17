/**
 * Samakan nomor Indonesia ke format 62xxxxxxxx (cermin backend/internal/phone.Normalize):
 * buang karakter non-angka, awalan 0 menjadi 62, awalan "+62"/"62" dibiarkan.
 */
export function normalizePhone(input: string): string {
  const digits = (input || '').replace(/\D/g, '');
  if (digits.startsWith('0')) return '62' + digits.slice(1);
  if (!digits.startsWith('62') && digits.length > 8) return '62' + digits;
  return digits;
}

/** Tautan wa.me ke nomor pembeli, dengan teks pembuka opsional. */
export function whatsappUrl(phone: string, text?: string): string {
  const base = `https://wa.me/${normalizePhone(phone)}`;
  return text ? `${base}?text=${encodeURIComponent(text)}` : base;
}
