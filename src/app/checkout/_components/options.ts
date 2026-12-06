import { normalizePhone } from '@/src/utils/phone';

export type DeliverySlot = 'subuh' | 'pagi' | 'sore';
export type PaymentMethod = 'qris' | 'transfer' | 'cod' | 'doku';

/** Teks slot yang dikirim ke server & tampil di nota. */
export const DELIVERY_LABELS: Record<DeliverySlot, string> = {
  subuh: 'Subuh Segar (05:30 - 07:00 WIB) — Masak Sarapan',
  pagi: 'Pagi Nyaman (08:30 - 10:30 WIB) — Belanja Harian',
  sore: 'Sore Hari (15:30 - 17:00 WIB) — Masak Malam',
};

export interface RecipientForm {
  fullName: string;
  whatsapp: string;
  address: string;
  subDistrict: string;
  city: string;
  notes: string;
  zoneId: string;
}

export type RecipientErrors = Partial<Record<keyof RecipientForm, string>>;

/** Pesan galat per bidang; objek kosong berarti formulir valid. Aturan WA lebih ketat dari server agar salah ketik terdeteksi di sini. */
export function validateRecipient(form: RecipientForm): RecipientErrors {
  const errors: RecipientErrors = {};
  if (!form.fullName.trim()) errors.fullName = 'Nama lengkap wajib diisi.';
  const wa = normalizePhone(form.whatsapp);
  if (!form.whatsapp.trim()) errors.whatsapp = 'Nomor WhatsApp wajib diisi.';
  else if (wa.length < 10 || wa.length > 15) errors.whatsapp = 'Nomor WhatsApp tidak valid. Contoh: 081329990699.';
  if (!form.address.trim()) errors.address = 'Alamat lengkap wajib diisi.';
  if (!form.subDistrict.trim()) errors.subDistrict = 'Kecamatan wajib diisi.';
  if (!form.city.trim()) errors.city = 'Kota / kabupaten wajib diisi.';
  return errors;
}
