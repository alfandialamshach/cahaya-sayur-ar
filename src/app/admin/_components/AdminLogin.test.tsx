import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

const api = vi.hoisted(() => ({ authLoginCustomer: vi.fn(), logoutSession: vi.fn() }));
vi.mock('@/src/services/api', () => api);

import AdminLogin from './AdminLogin';

function fill(code = '') {
  fireEvent.change(screen.getByLabelText('Username'), { target: { value: 'admin' } });
  fireEvent.change(screen.getByLabelText('Kata sandi'), { target: { value: 'sandi-admin-panjang' } });
  if (code) fireEvent.change(screen.getByLabelText(/Kode autentikator/), { target: { value: code } });
  fireEvent.click(screen.getByRole('button', { name: /Masuk/ }));
}

beforeEach(() => vi.clearAllMocks());

describe('AdminLogin', () => {
  it('mengirim username, password, dan kode autentikator (hanya angka) lalu membuka panel untuk admin', async () => {
    api.authLoginCustomer.mockResolvedValue({ user: { role: 'admin' } });
    const onAuthenticated = vi.fn();
    render(<AdminLogin onAuthenticated={onAuthenticated} />);
    fill('12ab34');
    await waitFor(() => expect(onAuthenticated).toHaveBeenCalled());
    expect(api.authLoginCustomer).toHaveBeenCalledWith('admin', 'sandi-admin-panjang', '1234');
  });

  it('tanpa kode, kode dikirim undefined (server yang memutuskan perlu atau tidak)', async () => {
    api.authLoginCustomer.mockResolvedValue({ user: { role: 'admin' } });
    render(<AdminLogin onAuthenticated={vi.fn()} />);
    fill();
    await waitFor(() => expect(api.authLoginCustomer).toHaveBeenCalled());
    expect(api.authLoginCustomer).toHaveBeenCalledWith('admin', 'sandi-admin-panjang', undefined);
  });

  it('akun pembeli ditolak: sesi yang baru terbuat dicabut dan panel tidak dibuka', async () => {
    api.authLoginCustomer.mockResolvedValue({ user: { role: 'customer' } });
    const onAuthenticated = vi.fn();
    render(<AdminLogin onAuthenticated={onAuthenticated} />);
    fill();
    await waitFor(() => expect(api.logoutSession).toHaveBeenCalled());
    expect(onAuthenticated).not.toHaveBeenCalled();
  });

  it('login gagal tidak membuka panel', async () => {
    api.authLoginCustomer.mockRejectedValue(new Error('email atau kata sandi tidak sesuai'));
    const onAuthenticated = vi.fn();
    render(<AdminLogin onAuthenticated={onAuthenticated} />);
    fill();
    await waitFor(() => expect(api.authLoginCustomer).toHaveBeenCalled());
    expect(onAuthenticated).not.toHaveBeenCalled();
  });
});
