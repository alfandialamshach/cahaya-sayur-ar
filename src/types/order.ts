import type { InvoiceData, HajatanInvoiceData } from '@/src/types/invoice';

export type OrderStatus = 'PENDING' | 'DIPROSES' | 'SELESAI' | 'DIBATALKAN';

/** Label status untuk pembeli; satu sumber agar Pesanan Saya dan Lacak tidak berbeda arti. */
export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  PENDING: 'Menunggu Konfirmasi',
  DIPROSES: 'Disiapkan / Diantar',
  SELESAI: 'Selesai Diterima',
  DIBATALKAN: 'Dibatalkan',
};

/** Perpindahan status yang diizinkan server; SELESAI dan DIBATALKAN bersifat final. */
export const ORDER_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  PENDING: ['DIPROSES', 'SELESAI', 'DIBATALKAN'],
  DIPROSES: ['SELESAI', 'DIBATALKAN'],
  SELESAI: [],
  DIBATALKAN: [],
};

export interface OrderRecord {
  id: string;
  type: 'checkout' | 'hajatan';
  createdAt: string;
  status: OrderStatus;
  checkoutData?: InvoiceData;
  hajatanData?: HajatanInvoiceData;
}
