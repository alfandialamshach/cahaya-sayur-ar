import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { authLoginCustomer } from '@/src/services/api';
import { useCustomerAuthStore } from './customerAuthStore';

const user = {
  id: 7,
  username: 'siti@example.com',
  fullName: 'Siti',
  email: 'siti@example.com',
  role: 'customer' as const,
};

beforeEach(() => {
  sessionStorage.clear();
  localStorage.clear();
  useCustomerAuthStore.setState({ customer: null, isAuthenticated: false, isHydrated: false });
});
afterEach(() => vi.restoreAllMocks());

describe('authLoginCustomer', () => {
  it('mengirim kredensial ke /auth/login dengan cookie dan tidak menyimpan token di storage', async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ data: { user } }) });
    vi.stubGlobal('fetch', fetchMock);

    const res = await authLoginCustomer('siti@example.com', 'rahasia-123');

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toMatch(/\/auth\/login$/);
    expect(init.method).toBe('POST');
    expect(init.credentials).toBe('include');
    expect(new Headers(init.headers).get('X-Requested-With')).toBe('XMLHttpRequest');
    expect(JSON.parse(init.body)).toEqual({ username: 'siti@example.com', password: 'rahasia-123' });
    expect(res.user.email).toBe('siti@example.com');
    expect(sessionStorage.length + localStorage.length).toBe(0);
  });

  it('melempar pesan server bila ditolak', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({ ok: false, json: async () => ({ error: 'email atau kata sandi tidak sesuai' }) }),
    );
    await expect(authLoginCustomer('siti@example.com', 'salah')).rejects.toThrow('email atau kata sandi tidak sesuai');
  });
});

describe('useCustomerAuthStore', () => {
  it('login mengisi sesi di memori saja, logout menghapusnya dan memanggil server', () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true });
    vi.stubGlobal('fetch', fetchMock);

    useCustomerAuthStore.getState().login(user);
    expect(useCustomerAuthStore.getState()).toMatchObject({ isAuthenticated: true });
    expect(useCustomerAuthStore.getState().customer?.fullName).toBe('Siti');
    expect(sessionStorage.length + localStorage.length).toBe(0);

    useCustomerAuthStore.getState().logout();
    expect(useCustomerAuthStore.getState()).toMatchObject({ isAuthenticated: false, customer: null });
    expect(fetchMock.mock.calls[0][0]).toMatch(/\/auth\/logout$/);
  });

  it('hydrate memulihkan sesi pembeli dari cookie, mengabaikan cookie admin atau sesi kosong', async () => {
    const mock = (body: unknown, ok = true) =>
      vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok, json: async () => ({ data: body }) }));

    mock(user);
    await useCustomerAuthStore.getState().hydrate();
    expect(useCustomerAuthStore.getState()).toMatchObject({ isAuthenticated: true, isHydrated: true });

    mock({ ...user, role: 'admin' });
    await useCustomerAuthStore.getState().hydrate();
    expect(useCustomerAuthStore.getState()).toMatchObject({ isAuthenticated: false, customer: null, isHydrated: true });

    mock(null, false);
    await useCustomerAuthStore.getState().hydrate();
    expect(useCustomerAuthStore.getState().isAuthenticated).toBe(false);
  });
});
