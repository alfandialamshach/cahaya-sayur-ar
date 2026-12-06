import { describe, expect, it } from 'vitest';
import { canPayOnline, isDokuPayment } from './payment';

describe('payment helpers', () => {
  it('mengenali DOKU tanpa peduli huruf besar/kecil', () => {
    expect(isDokuPayment('doku')).toBe(true);
    expect(isDokuPayment('COD')).toBe(false);
    expect(isDokuPayment(undefined)).toBe(false);
  });

  it('hanya pesanan DOKU aktif yang belum lunas bisa dibayar', () => {
    expect(canPayOnline('DOKU', 'UNPAID', 'PENDING')).toBe(true);
    expect(canPayOnline('DOKU', 'FAILED', 'DIPROSES')).toBe(true);
    expect(canPayOnline('DOKU', 'PAID', 'PENDING')).toBe(false);
    expect(canPayOnline('DOKU', 'UNPAID', 'DIBATALKAN')).toBe(false);
    expect(canPayOnline('QRIS', 'UNPAID', 'PENDING')).toBe(false);
  });
});
