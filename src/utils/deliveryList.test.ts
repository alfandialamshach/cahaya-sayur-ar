import { describe, expect, it } from 'vitest';
import type { OrderRecord } from '@/src/types/order';
import type { InvoiceData } from '@/src/types/invoice';
import { buildDeliveryList, deliveryListText } from './deliveryList';

const order = (id: string, status: OrderRecord['status'], d: Partial<InvoiceData>) =>
  ({
    id,
    type: 'checkout',
    status,
    createdAt: '',
    checkoutData: {
      fullName: id,
      whatsapp: '0812',
      address: 'Jl. ' + id,
      subDistrict: 'Wangon',
      city: 'Banyumas',
      deliveryTime: 'Subuh',
      shippingZoneName: 'Zona A',
      paymentMethod: 'COD',
      grandTotal: 21500,
      items: [],
      ...d,
    } as InvoiceData,
  }) as OrderRecord;

describe('buildDeliveryList', () => {
  const groups = buildDeliveryList([
    order('B', 'DIPROSES', { shippingZoneName: 'Zona B' }),
    order('A', 'DIPROSES', { paymentMethod: 'DOKU', paymentStatus: 'PAID' }),
    order('S', 'DIPROSES', { deliveryTime: 'Sore', paymentMethod: 'QRIS', notes: 'titip satpam' }),
    order('P', 'PENDING', {}),
    order('X', 'SELESAI', {}),
    { id: 'H', type: 'hajatan', status: 'DIPROSES', createdAt: '' },
  ]);

  it('hanya pesanan checkout DIPROSES, per slot lalu urut zona', () => {
    expect(groups.map((g) => g.slot)).toEqual(['Sore', 'Subuh']);
    expect(groups[1].stops.map((s) => s.id)).toEqual(['A', 'B']);
  });

  it('instruksi uang sesuai metode bayar', () => {
    const pay = Object.fromEntries(groups.flatMap((g) => g.stops).map((s) => [s.id, s.payment]));
    expect(pay.B).toMatch(/^Tagih Rp\s?21\.500$/);
    expect(pay.A).toBe('Lunas (online)');
    expect(pay.S).toMatch(/^QRIS: cek bukti bayar/);
  });

  it('teks kurir memuat alamat, catatan, dan tautan Maps yang di-encode', () => {
    const t = deliveryListText(groups);
    expect(t).toContain('*Subuh* (2 antaran)');
    expect(t).toContain('Jl. B, Wangon, Banyumas');
    expect(t).toContain('Catatan: titip satpam');
    expect(t).toContain('query=Jl.%20B%2C%20Wangon%2C%20Banyumas');
  });
});

describe('urutan tanggal antar', () => {
  it('mengurutkan kelompok menurut tanggal, bukan abjad label', () => {
    const groups = buildDeliveryList([
      order('lusa', 'DIPROSES', { deliveryTime: 'Kam, 10 Des · Pagi', deliveryDate: '2026-12-10' }),
      order('besok', 'DIPROSES', { deliveryTime: 'Rab, 9 Des · Subuh', deliveryDate: '2026-12-09' }),
    ]);
    expect(groups.map((g) => g.stops[0].id)).toEqual(['besok', 'lusa']);
  });
});
