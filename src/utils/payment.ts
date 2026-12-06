import type { OrderStatus } from '@/src/types/order';

export const isDokuPayment = (method?: string) => method?.toUpperCase() === 'DOKU';

/** Pesanan DOKU yang belum lunas dan masih aktif boleh dibuka halaman bayarnya. */
export function canPayOnline(
  method: string | undefined,
  paymentStatus: string | undefined,
  status: OrderStatus,
): boolean {
  return isDokuPayment(method) && paymentStatus !== 'PAID' && (status === 'PENDING' || status === 'DIPROSES');
}
