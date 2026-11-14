import type { OrderRecord } from '@/src/store/orderStore';

export interface CustomerRow {
  name: string;
  whatsapp: string;
  address: string;
  subDistrict: string;
  orderCount: number;
  totalSpent: number;
  lastOrderDate: string;
}

// Gabungkan pesanan (checkout + hajatan) menjadi satu baris per nomor WhatsApp.
export function buildCustomers(orders: OrderRecord[]): CustomerRow[] {
  const map = new Map<string, CustomerRow>();

  orders.forEach((o) => {
    const name = o.checkoutData?.fullName || o.hajatanData?.fullName || 'Pelanggan';
    const rawWa = o.checkoutData?.whatsapp || o.hajatanData?.whatsapp || '';
    const waClean = rawWa.replace(/[^0-9]/g, '');
    if (!waClean) return;

    const spent = o.checkoutData?.grandTotal || 0;
    const existing = map.get(waClean);
    if (existing) {
      existing.orderCount += 1;
      existing.totalSpent += spent;
    } else {
      map.set(waClean, {
        name,
        whatsapp: waClean,
        address: o.checkoutData?.address || o.hajatanData?.address || 'Wangon',
        subDistrict: o.checkoutData?.subDistrict || 'Wangon',
        orderCount: 1,
        totalSpent: spent,
        lastOrderDate: o.createdAt,
      });
    }
  });

  return Array.from(map.values());
}
