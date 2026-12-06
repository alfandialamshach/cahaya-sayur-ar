import { afterEach, describe, expect, it, vi } from 'vitest';
import { requestPasswordReset, resetPassword } from './api';

afterEach(() => vi.restoreAllMocks());

describe('reset kata sandi', () => {
  it('requestPasswordReset mengirim email ke /auth/forgot-password dan mengembalikan pesan server', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue({ ok: true, json: async () => ({ message: 'Jika email terdaftar, tautan dikirim.' }) });
    vi.stubGlobal('fetch', fetchMock);

    expect(await requestPasswordReset('siti@example.com')).toBe('Jika email terdaftar, tautan dikirim.');

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toMatch(/\/auth\/forgot-password$/);
    expect(init.method).toBe('POST');
    expect(JSON.parse(init.body)).toEqual({ email: 'siti@example.com' });
  });

  it('resetPassword mengirim token dan kata sandi baru, lalu melempar pesan server bila ditolak', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ message: 'Berhasil' }) });
    vi.stubGlobal('fetch', fetchMock);
    await resetPassword('1.2.abc', 'sandi-baru-456');
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toMatch(/\/auth\/reset-password$/);
    expect(JSON.parse(init.body)).toEqual({ token: '1.2.abc', password: 'sandi-baru-456' });

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({ ok: false, json: async () => ({ error: 'tautan reset tidak valid' }) }),
    );
    await expect(resetPassword('x', 'sandi-baru-456')).rejects.toThrow('tautan reset tidak valid');
  });
});
