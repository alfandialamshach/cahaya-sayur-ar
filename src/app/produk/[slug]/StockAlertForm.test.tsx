import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

const api = vi.hoisted(() => ({ fetchStockAlertsEnabled: vi.fn(), subscribeStockAlert: vi.fn() }));
vi.mock('@/src/services/api', () => api);

import StockAlertForm from './StockAlertForm';

beforeEach(() => vi.clearAllMocks());

describe('StockAlertForm', () => {
  it('tidak tampil bila fitur mati', async () => {
    api.fetchStockAlertsEnabled.mockResolvedValue(false);
    const { container } = render(<StockAlertForm productId={3} />);
    await waitFor(() => expect(api.fetchStockAlertsEnabled).toHaveBeenCalled());
    expect(container.innerHTML).toBe('');
  });

  it('mengirim nomor untuk produk ini lalu menampilkan konfirmasi', async () => {
    api.fetchStockAlertsEnabled.mockResolvedValue(true);
    api.subscribeStockAlert.mockResolvedValue('Kami akan mengabari lewat WhatsApp');
    render(<StockAlertForm productId={3} />);
    fireEvent.change(await screen.findByLabelText(/Nomor WhatsApp/), { target: { value: '081234567890' } });
    fireEvent.click(screen.getByRole('button', { name: /Kabari saya/ }));
    expect(await screen.findByRole('status')).toBeTruthy();
    expect(api.subscribeStockAlert).toHaveBeenCalledWith(3, '081234567890');
  });

  it('menampilkan pesan error dari server', async () => {
    api.fetchStockAlertsEnabled.mockResolvedValue(true);
    api.subscribeStockAlert.mockRejectedValue(new Error('nomor WhatsApp tidak valid'));
    render(<StockAlertForm productId={3} />);
    fireEvent.change(await screen.findByLabelText(/Nomor WhatsApp/), { target: { value: '0812' } });
    fireEvent.click(screen.getByRole('button', { name: /Kabari saya/ }));
    expect((await screen.findByRole('alert')).textContent).toContain('nomor WhatsApp tidak valid');
  });
});
