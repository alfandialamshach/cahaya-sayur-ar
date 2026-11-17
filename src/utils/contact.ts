import { whatsappUrl } from './phone';

/** Nomor WhatsApp toko (format 62…); satu-satunya tempat nomor ini ditulis di frontend. */
export const STORE_WA_NUMBER = '6281329990699';

/** Tautan wa.me ke toko, dengan teks pembuka opsional. */
export const storeWhatsappUrl = (text?: string) => whatsappUrl(STORE_WA_NUMBER, text);
