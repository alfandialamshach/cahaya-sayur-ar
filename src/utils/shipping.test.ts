import { describe, expect, it } from 'vitest';
import { calculateShipping, SHIPPING_ZONES } from './shipping';

// Nilai harus identik dengan backend/internal/service/shipping.go.
describe('calculateShipping', () => {
  it('keranjang kosong: tanpa ongkir', () => {
    const r = calculateShipping(0, 'wangon-kota');
    expect(r.netShippingFee).toBe(0);
    expect(r.amountNeededForFreeShipping).toBe(50000);
  });

  it('di bawah Rp50.000: ongkir penuh, tanpa subsidi', () => {
    const r = calculateShipping(49999, 'wangon-kota');
    expect(r.freeShippingSubsidy).toBe(0);
    expect(r.netShippingFee).toBe(10000);
  });

  it('mulai Rp50.000: subsidi maksimal Rp10.000', () => {
    expect(calculateShipping(50000, 'wangon-kota').netShippingFee).toBe(0);
    const far = calculateShipping(80000, 'luar-area');
    expect(far.freeShippingSubsidy).toBe(10000);
    expect(far.netShippingFee).toBe(15000);
  });

  it('zona tak dikenal memakai zona pertama', () => {
    expect(calculateShipping(10000, 'bulan').zone.id).toBe(SHIPPING_ZONES[0].id);
  });
});
