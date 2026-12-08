import type { OrderRecord } from '@/src/types/order';

interface PrepRow {
  name: string;
  unit: string;
  total: number;
  bySlot: Record<string, number>;
}

export interface PrepList {
  rows: PrepRow[];
  slots: string[];
  orderCount: number;
  /** Request hajatan aktif: rinciannya teks bebas, jadi tidak ikut dijumlahkan. */
  hajatanCount: number;
}

const ACTIVE = new Set<OrderRecord['status']>(['PENDING', 'DIPROSES']);
const NO_SLOT = 'Tanpa slot';

/** Jumlah barang yang harus disiapkan dari pesanan yang belum selesai, per produk/varian dan per slot antar. */
export function buildPrepList(orders: OrderRecord[]): PrepList {
  const rows = new Map<string, PrepRow>();
  const slots = new Map<string, string>(); // label slot -> tanggal antar
  let orderCount = 0;
  let hajatanCount = 0;

  for (const o of orders) {
    if (!ACTIVE.has(o.status)) continue;
    if (o.type === 'hajatan') {
      hajatanCount++;
      continue;
    }
    if (!o.checkoutData) continue;
    orderCount++;
    const slot = o.checkoutData.deliveryTime || NO_SLOT;
    slots.set(slot, o.checkoutData.deliveryDate ?? '');
    for (const it of o.checkoutData.items ?? []) {
      // Varian (mis. 250 gram vs 1 kg) dihitung terpisah; nota lama tanpa productId memakai nama + satuan.
      const key = it.productId ? `${it.productId}:${it.variantId ?? ''}` : `${it.name}|${it.unit}`;
      const row = rows.get(key) ?? { name: it.name, unit: it.unit, total: 0, bySlot: {} };
      row.total += it.quantity;
      row.bySlot[slot] = (row.bySlot[slot] ?? 0) + it.quantity;
      rows.set(key, row);
    }
  }

  return {
    rows: [...rows.values()].sort((a, b) => a.name.localeCompare(b.name, 'id')),
    slots: [...slots].sort(([a, x], [b, y]) => x.localeCompare(y) || a.localeCompare(b)).map(([slot]) => slot),
    orderCount,
    hajatanCount,
  };
}

/** Teks rekap untuk ditempel ke WhatsApp (pemasok/kurir). */
export function prepListText(list: PrepList): string {
  const lines = [`Rekap belanja (${list.orderCount} pesanan aktif)`];
  for (const r of list.rows) lines.push(`- ${r.name}: ${r.total} x ${r.unit}`);
  if (list.hajatanCount > 0) lines.push(`+ ${list.hajatanCount} request hajatan (cek rinciannya terpisah)`);
  return lines.join('\n');
}
