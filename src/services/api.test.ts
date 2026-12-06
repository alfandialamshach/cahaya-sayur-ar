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
      vi.fn().mockResolvedValue({ ok: false, json: async () => ({ error: 'stok Bayam tidak mencukupi' }) }),
    );
    await expect(submitCheckoutOrderToBackend(payload)).rejects.toThrow('stok Bayam tidak mencukupi');
  });
});

describe('fetchMyOrders', () => {
  it('memetakan pesanan checkout dan hajatan, terbaru dulu, dengan cookie sesi', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        data: {
          orders: [
            {
              id: 'CS-AR-1',
              createdAt: '2026-11-10T07:00:00Z',
              status: 'PENDING',
              fullName: 'Siti',
              whatsapp: '0812',
              address: 'A',
              grandTotal: 20000,
              promoDiscount: 500,
              items: [],
            },
          ],
          hajatan: [
            {
              id: 'HAJATAN-1',
              createdAt: '2026-11-12T07:00:00Z',
              status: 'DIPROSES',
              fullName: 'Siti',
              whatsapp: '0812',
              eventType: 'Hajatan',
              eventDate: '2026-12-01',
              address: 'A',
              requestDetails: '10 kg',
            },
          ],
        },
      }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const { fetchMyOrders } = await import('./api');
    const list = await fetchMyOrders();

    expect(fetchMock.mock.calls[0][0]).toMatch(/\/account\/orders$/);
    expect(fetchMock.mock.calls[0][1].credentials).toBe('include');
    expect(list.map((o) => o.id)).toEqual(['HAJATAN-1', 'CS-AR-1']);
    expect(list[1].checkoutData?.discountAmount).toBe(500);
    expect(list[1].checkoutData?.date).toMatch(/2026/);
    expect(list[1].checkoutData?.date).not.toContain('T07:00');
    expect(list[0].hajatanData?.requestId).toBe('HAJATAN-1');
  });

  it('melempar error bila server menolak (mis. sesi habis)', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, json: async () => ({}) }));
    const { fetchMyOrders } = await import('./api');
    await expect(fetchMyOrders()).rejects.toThrow();
  });
});
