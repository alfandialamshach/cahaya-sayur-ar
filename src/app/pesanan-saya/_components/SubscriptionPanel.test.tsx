import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { OrderRecord } from '@/src/types/order';
import type { InvoiceData } from '@/src/types/invoice';

const api = vi.hoisted(() => ({
  fetchMySubscriptions: vi.fn(),
  createSubscription: vi.fn(),
  setSubscriptionActive: vi.fn(),
  deleteSubscription: vi.fn(),
}));
vi.mock('@/src/services/api', () => api);

import SubscriptionPanel from './SubscriptionPanel';

const orders = [
  {
    id: 'CS-AR-1',
    type: 'checkout',
    status: 'SELESAI',
    createdAt: '',
    checkoutData: { items: [{ name: 'Bayam', unit: 'ikat', price: 5000, quantity: 2 }] } as unknown as InvoiceData,
  },
] as OrderRecord[];

beforeEach(() => vi.clearAllMocks());

describe('SubscriptionPanel', () => {
  it('tersembunyi bila fitur mati', async () => {
    api.fetchMySubscriptions.mockResolvedValue({ enabled: false, items: [] });
    const { container } = render(<SubscriptionPanel orders={orders} />);
    await waitFor(() => expect(api.fetchMySubscriptions).toHaveBeenCalled());
    expect(container.innerHTML).toBe('');
  });

  it('membuat langganan dari pesanan dan hari yang dipilih', async () => {
    api.fetchMySubscriptions.mockResolvedValue({ enabled: true, items: [] });
    api.createSubscription.mockResolvedValue({ id: 1, orderId: 'CS-AR-1', weekday: 4, active: true });
    render(<SubscriptionPanel orders={orders} />);
    fireEvent.change(await screen.findByLabelText('Hari antar'), { target: { value: '4' } });
    fireEvent.click(screen.getByRole('button', { name: 'Buat Langganan' }));
    await waitFor(() => expect(api.createSubscription).toHaveBeenCalledWith('CS-AR-1', 4));
  });

  it('menjeda langganan yang aktif', async () => {
    api.fetchMySubscriptions.mockResolvedValue({
      enabled: true,
      items: [{ id: 9, orderId: 'CS-AR-1', weekday: 1, active: true }],
    });
    api.setSubscriptionActive.mockResolvedValue(undefined);
    render(<SubscriptionPanel orders={orders} />);
    expect(await screen.findByText('Tiap Senin')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Jeda/ }));
    await waitFor(() => expect(api.setSubscriptionActive).toHaveBeenCalledWith(9, false));
  });
});
