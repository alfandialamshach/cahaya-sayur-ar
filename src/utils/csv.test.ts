import { describe, expect, it } from 'vitest';
import { ordersToCsv } from './csv';
import type { OrderRecord } from '@/src/types/order';

const order: OrderRecord = {
  id: 'CS-1',
  type: 'checkout',
  createdAt: '2026-01-01T00:00:00Z',
  status: 'PENDING',
  checkoutData: {
    orderId: 'CS-1',
    date: '1 Jan 2026',
    fullName: '=HYPERLINK("x")',
    whatsapp: '0812',
    address: 'Jl. "Mawar", 1',
    subDistrict: '',
    city: '',
    deliveryTime: 'Pagi',
    paymentMethod: 'cod',
    items: [{ name: 'Bayam', unit: 'ikat', price: 3000, quantity: 2 }],
    subtotal: 6000,
    shippingZoneName: '',
    baseShippingFee: 0,
    freeShippingSubsidy: 0,
    netShippingFee: 0,
    grandTotal: 6000,
  },
};

describe('ordersToCsv', () => {
  it('menetralkan rumus dan meng-escape kutip', () => {
    const csv = ordersToCsv([order]);
    expect(csv).toContain(`"'=HYPERLINK(""x"")"`);
    expect(csv).toContain('"Jl. ""Mawar"", 1"');
    expect(csv).toContain('"Bayam x2 ikat"');
  });
});
