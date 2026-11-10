import { afterEach, describe, expect, it, vi } from 'vitest';
import { submitCheckoutOrderToBackend } from './api';

const payload = {
  fullName: 'Siti',
  whatsapp: '081234567890',
  address: 'Jl. Mawar 1',
  subDistrict: 'Wangon',
  city: 'Banyumas',
  deliveryTime: 'Pagi',
  paymentMethod: 'COD',
  shippingZoneId: 'wangon-kota',
  items: [{ productId: 1, quantity: 2 }],
};

afterEach(() => vi.restoreAllMocks());

describe('submitCheckoutOrderToBackend', () => {
  it('mengirim hanya id/jumlah (tanpa harga) dan memetakan hasil server', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        data: {
          id: 'CS-AR-ABCDE12345',
          createdAt: '2026-11-10T07:00:00Z',
          ...payload,
          items: [{ name: 'Bayam', unit: 'ikat', price: 5000, quantity: 2 }],
          subtotal: 10000,
          promoDiscount: 0,
          shippingZoneName: 'Wangon Kota',
          baseShippingFee: 10000,
          freeShippingSubsidy: 0,
          netShippingFee: 10000,
          grandTotal: 20000,
        },
      }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const invoice = await submitCheckoutOrderToBackend(payload);

    const sent = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(sent.items).toEqual([{ productId: 1, quantity: 2 }]);
    expect(sent).not.toHaveProperty('grandTotal');
    expect(invoice.orderId).toBe('CS-AR-ABCDE12345');
    expect(invoice.grandTotal).toBe(20000);
  });

  it('melempar pesan error dari server bila gagal', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({ ok: false, json: async () => ({ error: 'stok Bayam tidak mencukupi' }) })
    );
    await expect(submitCheckoutOrderToBackend(payload)).rejects.toThrow('stok Bayam tidak mencukupi');
  });
});
