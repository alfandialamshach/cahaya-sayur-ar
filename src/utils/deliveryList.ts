import type { OrderRecord } from '@/src/types/order';
import { isDokuPayment } from '@/src/utils/payment';
import { formatRupiah } from '@/src/utils/format';

interface DeliveryStop {
  id: string;
  name: string;
  whatsapp: string;
  address: string;
  zone: string;
  /** Apa yang harus dilakukan kurir soal uang, mis. "Tagih Rp 21.500". */
  payment: string;
  notes: string;
  mapsUrl: string;
}

export interface DeliveryGroup {
  slot: string;
  stops: DeliveryStop[];
}

const NO_SLOT = 'Tanpa slot';

// Nota lama bisa tanpa metode bayar/zona: semua field diperlakukan opsional agar panel tidak crash.
function paymentInstruction(method = '', paymentStatus: string | undefined, total = 0): string {
  if (method.toUpperCase() === 'COD') return `Tagih ${formatRupiah(total)}`;
  if (isDokuPayment(method))
    return paymentStatus === 'PAID' ? 'Lunas (online)' : `Belum lunas online: ${formatRupiah(total)}`;
  return `${method || 'Pembayaran'}: cek bukti bayar ${formatRupiah(total)}`;
}

/** Daftar antar untuk kurir: pesanan DIPROSES, per slot, lalu urut zona agar satu arah. */
export function buildDeliveryList(orders: OrderRecord[]): DeliveryGroup[] {
  const groups = new Map<string, DeliveryStop[]>();
  const dates = new Map<string, string>();
  for (const o of orders) {
    const d = o.checkoutData;
    if (o.status !== 'DIPROSES' || o.type !== 'checkout' || !d) continue;
    const address = [d.address, d.subDistrict, d.city].filter(Boolean).join(', ');
    const slot = d.deliveryTime || NO_SLOT;
    dates.set(slot, d.deliveryDate ?? '');
    const stop: DeliveryStop = {
      id: o.id,
      name: d.fullName ?? '',
      whatsapp: d.whatsapp ?? '',
      address,
      zone: d.shippingZoneName ?? '',
      payment: paymentInstruction(d.paymentMethod, d.paymentStatus, d.grandTotal),
      notes: d.notes ?? '',
      mapsUrl: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`,
    };
    groups.set(slot, [...(groups.get(slot) ?? []), stop]);
  }
  return [...groups.entries()]
    .sort(([a], [b]) => (dates.get(a) ?? '').localeCompare(dates.get(b) ?? '') || a.localeCompare(b))
    .map(([slot, stops]) => ({
      slot,
      stops: stops.sort((a, b) => a.zone.localeCompare(b.zone) || a.address.localeCompare(b.address, 'id')),
    }));
}

/** Teks untuk ditempel ke WhatsApp kurir. */
export function deliveryListText(groups: DeliveryGroup[]): string {
  const lines: string[] = [];
  for (const g of groups) {
    lines.push(`*${g.slot}* (${g.stops.length} antaran)`);
    g.stops.forEach((s, i) => {
      lines.push(`${i + 1}. ${s.name} - ${s.whatsapp}`, `   ${s.address}`, `   ${s.payment}`);
      if (s.notes) lines.push(`   Catatan: ${s.notes}`);
      lines.push(`   ${s.mapsUrl}`);
    });
    lines.push('');
  }
  return lines.join('\n').trim();
}
