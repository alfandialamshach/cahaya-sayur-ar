import { describe, expect, it } from 'vitest';
import { formatDeliveryDate, relativeDeliveryDate, withDeliveryDate } from './delivery';

describe('tanggal antar', () => {
  // 8 Des 2026 pukul 23:30 WIB (masih 8 Des di WIB, meski jam server bisa berbeda)
  const now = new Date('2026-12-08T16:30:00Z');

  it('memberi label hari ini dan besok menurut WIB', () => {
    expect(relativeDeliveryDate('2026-12-08', now)).toBe(`Hari ini, ${formatDeliveryDate('2026-12-08')}`);
    expect(relativeDeliveryDate('2026-12-09', now)).toBe(`Besok, ${formatDeliveryDate('2026-12-09')}`);
    expect(relativeDeliveryDate('2026-12-10', now)).toBe(formatDeliveryDate('2026-12-10'));
  });

  it('menambahkan tanggal hanya bila ada', () => {
    expect(withDeliveryDate('Subuh', '2026-12-09')).toMatch(/9 Des · Subuh$/);
    expect(withDeliveryDate('Subuh', undefined)).toBe('Subuh');
  });
});
