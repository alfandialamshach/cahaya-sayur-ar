import type { InvoiceData, HajatanInvoiceData } from '@/src/types/invoice';

export type OrderStatus = 'PENDING' | 'DIPROSES' | 'SELESAI' | 'DIBATALKAN';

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
