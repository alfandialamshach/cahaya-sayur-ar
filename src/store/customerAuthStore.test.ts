import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { authLoginWithGoogle } from '@/src/services/api';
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
  useCustomerAuthStore.setState({ customer: null, token: null, isAuthenticated: false });
});
afterEach(() => vi.restoreAllMocks());

describe('authLoginWithGoogle', () => {
  it('mengirim idToken ke /auth/google dan menyimpan token sesi', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ data: { token: 'jwt-sesi', user } }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const res = await authLoginWithGoogle('id-token-google');

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toMatch(/\/auth\/google$/);
    expect(init.method).toBe('POST');
    expect(JSON.parse(init.body)).toEqual({ idToken: 'id-token-google' });
    expect(res.user.email).toBe('siti@example.com');
    expect(sessionStorage.getItem('cahaya_customer_jwt')).toBe('jwt-sesi');
  });

  it('melempar pesan server dan tidak menyimpan token bila ditolak', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, json: async () => ({ error: 'token Google tidak valid' }) }));
    await expect(authLoginWithGoogle('palsu')).rejects.toThrow('token Google tidak valid');
    expect(sessionStorage.getItem('cahaya_customer_jwt')).toBeNull();
  });
});

describe('useCustomerAuthStore', () => {
  it('login menyimpan sesi, logout menghapusnya', () => {
    useCustomerAuthStore.getState().login(user, 'jwt-sesi');
    expect(useCustomerAuthStore.getState()).toMatchObject({ isAuthenticated: true, token: 'jwt-sesi' });
    expect(useCustomerAuthStore.getState().customer?.fullName).toBe('Siti');
    expect(sessionStorage.getItem('cahaya_customer_jwt')).toBe('jwt-sesi');

    useCustomerAuthStore.getState().logout();
    expect(useCustomerAuthStore.getState()).toMatchObject({ isAuthenticated: false, customer: null, token: null });
    expect(sessionStorage.getItem('cahaya_customer_jwt')).toBeNull();
  });
});
