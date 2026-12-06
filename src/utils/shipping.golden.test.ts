import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { calculateShipping, SHIPPING_ZONES } from './shipping';

// Berkas yang sama dibaca tes Go (backend/internal/service/shipping_test.go): aturan ongkir frontend dan backend tidak bisa berbeda diam-diam.
const golden = JSON.parse(
  fs.readFileSync(path.resolve(__dirname, '../../backend/internal/service/testdata/shipping_cases.json'), 'utf8'),
) as {
  zones: Record<string, { name: string; baseFee: number }>;
  cases: { zone: string; subtotal: number; baseFee: number; subsidy: number; net: number }[];
};

describe('aturan ongkir sama dengan backend', () => {
  it('zona (id, nama, tarif) identik', () => {
    expect(SHIPPING_ZONES.length).toBe(Object.keys(golden.zones).length);
    for (const z of SHIPPING_ZONES) {
      expect(golden.zones[z.id], `zona ${z.id}`).toEqual({ name: z.name, baseFee: z.baseFee });
    }
  });

  it.each(golden.cases)('$zone subtotal $subtotal', (c) => {
    const r = calculateShipping(c.subtotal, c.zone);
    expect([r.baseFee, r.freeShippingSubsidy, r.netShippingFee]).toEqual([c.baseFee, c.subsidy, c.net]);
  });
});
