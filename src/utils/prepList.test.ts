import { describe, expect, it } from 'vitest';
import type { OrderRecord } from '@/src/types/order';
import type { InvoiceData } from '@/src/types/invoice';
import { buildPrepList, prepListText } from './prepList';

const order = (id: string, status: OrderRecord['status'], deliveryTime: string, items: InvoiceData['items']) =>
  ({
    id,
    type: 'checkout',
    status,
    createdAt: '',
    checkoutData: { deliveryTime, items } as InvoiceData,
  }) as OrderRecord;

const bayam = { productId: 1, name: 'Bayam', unit: 'ikat', price: 5000 };
const cabai250 = { productId: 2, variantId: 'v250', name: 'Cabai', unit: '250 gram', price: 9000 };
const cabai1kg = { productId: 2, variantId: 'v1kg', name: 'Cabai', unit: '1 kg', price: 30000 };

describe('buildPrepList', () => {
  const list = buildPrepList([
    order('A', 'PENDING', 'Subuh', [
      { ...bayam, quantity: 2 },
      { ...cabai250, quantity: 1 },
    ]),
    order('B', 'DIPROSES', 'Sore', [
      { ...bayam, quantity: 3 },
      { ...cabai1kg, quantity: 1 },
    ]),
    order('C', 'SELESAI', 'Subuh', [{ ...bayam, quantity: 100 }]),
    order('D', 'DIBATALKAN', 'Subuh', [{ ...bayam, quantity: 100 }]),
    { id: 'H', type: 'hajatan', status: 'PENDING', createdAt: '' },
    { id: 'H2', type: 'hajatan', status: 'SELESAI', createdAt: '' },
  ]);

  it('hanya menghitung pesanan aktif, per produk dan per slot', () => {
    expect(list.orderCount).toBe(2);
    const b = list.rows.find((r) => r.name === 'Bayam')!;
    expect(b.total).toBe(5);
    expect(b.bySlot).toEqual({ Subuh: 2, Sore: 3 });
    expect(list.slots).toEqual(['Sore', 'Subuh']);
  });

  it('memisahkan varian produk yang sama', () => {
    const cabai = list.rows.filter((r) => r.name === 'Cabai').map((r) => `${r.unit}=${r.total}`);
    expect(cabai.sort()).toEqual(['1 kg=1', '250 gram=1']);
  });

  it('menghitung request hajatan aktif tanpa menjumlahkannya', () => {
    expect(list.hajatanCount).toBe(1);
    expect(prepListText(list)).toContain('+ 1 request hajatan');
    expect(prepListText(list)).toContain('- Bayam: 5 x ikat');
  });

  it('kosong bila tidak ada pesanan aktif', () => {
    expect(buildPrepList([]).rows).toEqual([]);
  });
});
