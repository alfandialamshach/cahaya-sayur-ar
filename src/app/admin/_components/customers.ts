import type { OrderRecord } from '@/src/types/order';
import { normalizePhone } from '@/src/utils/phone';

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
    if (o.status === 'DIBATALKAN') return; // pesanan batal bukan belanja
    const name = o.checkoutData?.fullName || o.hajatanData?.fullName || 'Pelanggan';
    const rawWa = o.checkoutData?.whatsapp || o.hajatanData?.whatsapp || '';
    const waClean = rawWa.replace(/[^0-9]/g, '');
    if (!waClean) return;

    // Kunci memakai format 62...: "0812…", "+62812…", dan "62812…" adalah orang yang sama.
    const key = normalizePhone(rawWa);
    const spent = o.checkoutData?.grandTotal || 0;
    const existing = map.get(key);
    if (existing) {
      existing.orderCount += 1;
      existing.totalSpent += spent;
    } else {
      map.set(key, {
        name,
        whatsapp: waClean,
        address: o.checkoutData?.address || o.hajatanData?.address || 'Wangon',
        subDistrict: o.checkoutData?.subDistrict || 'Wangon',
        orderCount: 1,
        totalSpent: spent,
        // Pesanan datang terbaru-dulu, jadi yang pertama dilihat adalah pesanan terakhir.
        lastOrderDate: o.checkoutData?.date || o.hajatanData?.date || o.createdAt,
      });
    }
  });

  return Array.from(map.values());
}
