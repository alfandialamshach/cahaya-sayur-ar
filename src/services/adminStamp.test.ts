import { afterEach, describe, expect, it, vi } from 'vitest';
import { adminFetchOrdersStamp } from './api';

afterEach(() => vi.restoreAllMocks());

describe('adminFetchOrdersStamp', () => {
  it('menggabungkan jumlah dan waktu ubah terakhir menjadi satu cap yang bisa dibandingkan', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ data: { count: 12, latestUpdate: '2026-11-22T01:00:00Z' } }),
    });
    vi.stubGlobal('fetch', fetchMock);

    expect(await adminFetchOrdersStamp()).toBe('12|2026-11-22T01:00:00Z');
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toMatch(/\/admin\/orders\/stamp$/);
    expect(init.credentials).toBe('include');
  });

  it('melempar galat bila ditolak (mis. sesi admin berakhir), supaya polling tidak menganggapnya "tidak berubah"', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, json: async () => ({}) }));
    await expect(adminFetchOrdersStamp()).rejects.toThrow();
  });
});
