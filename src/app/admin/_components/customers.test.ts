import { describe, expect, it } from 'vitest';
import { buildCustomers } from './customers';
import type { OrderRecord } from '@/src/types/order';
import type { InvoiceData } from '@/src/types/invoice';

const order = (
  id: string,
  whatsapp: string,
  grandTotal: number,
  status: OrderRecord['status'] = 'SELESAI',
): OrderRecord => ({
  id,
  type: 'checkout',
  createdAt: '2026-11-17T09:00:00+07:00',
  status,
  checkoutData: {
    fullName: 'Budi',
    whatsapp,
    address: 'Jl. A',
    subDistrict: 'Wangon',
    grandTotal,
    date: '17 November 2026',
  } as InvoiceData,
});

describe('buildCustomers', () => {
  it('pesanan dibatalkan tidak dihitung sebagai belanja', () => {
    const [c] = buildCustomers([order('A', '081211110001', 30000), order('B', '081211110001', 900000, 'DIBATALKAN')]);
    expect(c.orderCount).toBe(1);
    expect(c.totalSpent).toBe(30000);
  });

  it('pelanggan yang hanya punya pesanan batal tidak muncul', () => {
    expect(buildCustomers([order('A', '081211110001', 5000, 'DIBATALKAN')])).toHaveLength(0);
  });

  it('format 0812…, 62812…, dan +62812… dianggap satu pelanggan', () => {
    const list = buildCustomers([
      order('A', '081211110001', 1000),
      order('B', '+6281211110001', 2000),
      order('C', '6281211110001', 3000),
    ]);
    expect(list).toHaveLength(1);
    expect(list[0].orderCount).toBe(3);
    expect(list[0].totalSpent).toBe(6000);
  });

  it('tanggal terakhir memakai teks terformat, bukan ISO mentah', () => {
    expect(buildCustomers([order('A', '081211110001', 1000)])[0].lastOrderDate).toBe('17 November 2026');
  });
});
