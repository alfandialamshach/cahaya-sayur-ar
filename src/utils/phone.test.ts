import { describe, expect, it } from 'vitest';
import { normalizePhone, whatsappUrl } from './phone';

describe('normalizePhone', () => {
  it('menyamakan semua format ke 62...', () => {
    for (const input of [
      '081211110001',
      '6281211110001',
      '+6281211110001',
      '0812-1111-0001',
      '+62 812 1111 0001',
      '81211110001',
    ]) {
      expect(normalizePhone(input)).toBe('6281211110001');
    }
  });
  it('input kosong atau tanpa angka menjadi string kosong', () => {
    expect(normalizePhone('')).toBe('');
    expect(normalizePhone('abc')).toBe('');
  });
});

describe('whatsappUrl', () => {
  it('tidak menggandakan 62 dan meng-encode teks', () => {
    expect(whatsappUrl('6281211110003')).toBe('https://wa.me/6281211110003');
    expect(whatsappUrl('+6281211110002', 'Halo & salam')).toBe('https://wa.me/6281211110002?text=Halo%20%26%20salam');
  });
});
