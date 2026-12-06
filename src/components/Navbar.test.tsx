import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import type { Product } from '@/src/types/product';

vi.mock('next/navigation', () => ({ usePathname: () => '/', useRouter: () => ({ push: vi.fn() }) }));
vi.mock('@/src/services/api', () => ({ logoutSession: vi.fn() }));

import Navbar from './Navbar';
import { useCartStore } from '@/src/store/cartStore';

describe('Navbar badge keranjang', () => {
  beforeEach(() => useCartStore.getState().clearCart());

  it('tersembunyi saat kosong, dan ikut berubah saat keranjang berubah tanpa pindah halaman', () => {
    render(<Navbar />);
    const link = () => screen.getAllByRole('link', { name: /Keranjang/ })[0];
    expect(link().textContent?.trim()).toBe('Keranjang');

    act(() =>
      useCartStore
        .getState()
        .addItem({ id: 1, name: 'Bayam', price: 5000, category: 'sayuran', stock: 10 } as Product, 2),
    );
    expect(link().textContent).toContain('2');

    act(() => useCartStore.getState().clearCart());
    expect(link().textContent?.trim()).toBe('Keranjang');
  });
});
