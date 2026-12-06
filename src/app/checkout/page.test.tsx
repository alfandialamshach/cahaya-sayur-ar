import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { InvoiceData } from '@/src/types/invoice';
import type { Product } from '@/src/types/product';

const submit = vi.fn();
const myOrders = vi.fn();

vi.mock('next/navigation', () => ({ useSearchParams: () => new URLSearchParams() }));
vi.mock('@/src/services/api', () => ({
  fetchProductsFromBackend: vi.fn().mockResolvedValue([]),
  validatePromoCodeWithBackend: vi.fn(),
  fetchDokuEnabled: vi.fn().mockResolvedValue(false),
  startDokuPayment: vi.fn(),
  fetchMyOrders: (...args: unknown[]) => myOrders(...args),
  submitCheckoutOrderToBackend: (...args: unknown[]) => submit(...args),
}));

import CheckoutPage from './page';
import { useCartStore } from '@/src/store/cartStore';
import { useUserProfileStore } from '@/src/store/userProfileStore';
import { useCustomerAuthStore } from '@/src/store/customerAuthStore';
import type { OrderRecord } from '@/src/types/order';

const invoice: InvoiceData = {
  orderId: 'CS-AR-TEST123',
  date: '2026-01-01',
  fullName: 'Budi',
  whatsapp: '081329990699',
  address: 'Jl. Mawar',
  subDistrict: 'Wangon',
  city: 'Kabupaten Banyumas',
  deliveryTime: 'Subuh Segar',
  paymentMethod: 'QRIS',
  items: [{ name: 'Bayam', unit: 'ikat', price: 5000, quantity: 2 }],
  subtotal: 10000,
  shippingZoneName: 'Wangon Kota',
  baseShippingFee: 10000,
  freeShippingSubsidy: 0,
  netShippingFee: 10000,
  grandTotal: 20000,
};

const fill = (placeholder: RegExp, value: string) =>
  fireEvent.change(screen.getByPlaceholderText(placeholder), { target: { value } });

describe('CheckoutPage', () => {
  beforeEach(() => {
    submit.mockReset();
    myOrders.mockReset().mockResolvedValue([]);
    useCustomerAuthStore.setState({ customer: null, isAuthenticated: false });
    useCartStore.getState().clearCart();
    useUserProfileStore.getState().clearProfile();
  });

  it('keranjang kosong: tampilkan ajakan belanja, bukan formulir', () => {
    render(<CheckoutPage />);
    expect(screen.getByText(/Keranjang Belanja Anda Kosong/)).toBeTruthy();
  });

  it('kirim pesanan: payload ke server benar, keranjang dikosongkan, modal sukses tampil', async () => {
    useCartStore
      .getState()
      .addItem({ id: 1, name: 'Bayam', price: 5000, category: 'sayuran', stock: 10 } as Product, 2);
    submit.mockResolvedValue(invoice);
    render(<CheckoutPage />);

    fill(/Budi Santoso/, 'Budi');
    fill(/081329990699/, '081329990699');
    fill(/Kalipetung/, 'Jl. Mawar');
    fill(/Contoh: Wangon/, 'Wangon');
    fireEvent.click(screen.getByRole('button', { name: /Buat Pesanan Sekarang/ }));

    await waitFor(() => expect(screen.getByText('Pesanan Berhasil Dibuat!')).toBeTruthy());
    expect(submit).toHaveBeenCalledTimes(1);
    expect(submit.mock.calls[0][0]).toMatchObject({
      fullName: 'Budi',
      shippingZoneId: 'wangon-kota',
      paymentMethod: 'QRIS',
      items: [{ productId: 1, quantity: 2 }],
    });
    expect(screen.getByText('CS-AR-TEST123')).toBeTruthy();
    expect(useCartStore.getState().items).toHaveLength(0);
    expect(useUserProfileStore.getState().profile?.address).toBe('Jl. Mawar');
  });

  it('formulir kosong: galat muncul di bawah bidang, fokus ke bidang pertama, server tidak dipanggil', async () => {
    useCartStore
      .getState()
      .addItem({ id: 1, name: 'Bayam', price: 5000, category: 'sayuran', stock: 10 } as Product, 1);
    render(<CheckoutPage />);
    fireEvent.click(screen.getAllByRole('button', { name: /Buat Pesanan/ })[0]);

    await waitFor(() => expect(screen.getAllByRole('alert').length).toBeGreaterThanOrEqual(3));
    expect(submit).not.toHaveBeenCalled();
    expect(document.activeElement?.id).toBe('field-fullName');

    // memperbaiki bidang menghapus galatnya
    fill(/Budi Santoso/, 'Budi');
    expect(screen.queryByText('Nama lengkap wajib diisi.')).toBeNull();
  });

  it('nomor WA terlalu pendek ditolak di sisi klien', async () => {
    useCartStore
      .getState()
      .addItem({ id: 1, name: 'Bayam', price: 5000, category: 'sayuran', stock: 10 } as Product, 1);
    render(<CheckoutPage />);
    fill(/Budi Santoso/, 'Budi');
    fill(/081329990699/, '0813');
    fill(/Kalipetung/, 'Jl. Mawar');
    fill(/Contoh: Wangon/, 'Wangon');
    fireEvent.click(screen.getAllByRole('button', { name: /Buat Pesanan/ })[0]);
    await waitFor(() => expect(screen.getByText(/Nomor WhatsApp tidak valid/)).toBeTruthy());
    expect(submit).not.toHaveBeenCalled();
  });

  it('modal sukses menautkan ke halaman lacak dengan ID pesanan', async () => {
    useCartStore
      .getState()
      .addItem({ id: 1, name: 'Bayam', price: 5000, category: 'sayuran', stock: 10 } as Product, 2);
    submit.mockResolvedValue(invoice);
    render(<CheckoutPage />);
    fill(/Budi Santoso/, 'Budi');
    fill(/081329990699/, '081329990699');
    fill(/Kalipetung/, 'Jl. Mawar');
    fill(/Contoh: Wangon/, 'Wangon');
    fireEvent.click(screen.getAllByRole('button', { name: /Buat Pesanan/ })[0]);
    const link = await screen.findByRole('link', { name: /Lacak Pesanan Ini/ });
    expect(link.getAttribute('href')).toBe('/lacak?id=CS-AR-TEST123');
  });

  it('server menolak: keranjang tetap ada dan tidak ada modal sukses', async () => {
    useCartStore
      .getState()
      .addItem({ id: 1, name: 'Bayam', price: 5000, category: 'sayuran', stock: 10 } as Product, 1);
    submit.mockRejectedValue(new Error('stok tidak cukup'));
    render(<CheckoutPage />);

    fill(/Budi Santoso/, 'Budi');
    fill(/081329990699/, '081329990699');
    fill(/Kalipetung/, 'Jl. Mawar');
    fill(/Contoh: Wangon/, 'Wangon');
    fireEvent.click(screen.getByRole('button', { name: /Buat Pesanan Sekarang/ }));

    await waitFor(() => expect(submit).toHaveBeenCalled());
    await waitFor(() =>
      expect((screen.getByRole('button', { name: /Buat Pesanan Sekarang/ }) as HTMLButtonElement).disabled).toBe(false),
    );
    expect(screen.queryByText('Pesanan Berhasil Dibuat!')).toBeNull();
    expect(useCartStore.getState().items).toHaveLength(1);
  });

  it('pembeli login: alamat dan zona diisi dari pesanan checkout terakhir', async () => {
    useCartStore
      .getState()
      .addItem({ id: 1, name: 'Bayam', price: 5000, category: 'sayuran', stock: 10 } as Product, 1);
    useCustomerAuthStore.setState({
      customer: { id: 7, username: 'siti', fullName: 'Siti', phone: '0812', role: 'customer' } as never,
      isAuthenticated: true,
    });
    const rec = (createdAt: string, address: string, zone: string) =>
      ({
        id: address,
        type: 'checkout',
        status: 'SELESAI',
        createdAt,
        checkoutData: { ...invoice, address, subDistrict: 'Jatilawang', shippingZoneName: zone },
      }) as OrderRecord;
    myOrders.mockResolvedValue([
      rec('2026-01-01T00:00:00Z', 'Jl. Lama', 'Wangon Kota & Sekitarnya (0 - 5 km)'),
      rec('2026-02-01T00:00:00Z', 'Jl. Terbaru 9', 'Jatilawang / Purwojati (5 - 10 km)'),
    ]);
    render(<CheckoutPage />);
    await waitFor(() =>
      expect((screen.getByPlaceholderText(/Kalipetung/) as HTMLTextAreaElement).value).toBe('Jl. Terbaru 9'),
    );
    expect((screen.getByPlaceholderText(/Contoh: Wangon/) as HTMLInputElement).value).toBe('Jatilawang');
    expect((document.getElementById('field-zoneId') as HTMLSelectElement).value).toBe('jatilawang-purwojati');
  });

  it('tamu: riwayat pesanan tidak diminta', () => {
    useCartStore
      .getState()
      .addItem({ id: 1, name: 'Bayam', price: 5000, category: 'sayuran', stock: 10 } as Product, 1);
    render(<CheckoutPage />);
    expect(myOrders).not.toHaveBeenCalled();
  });
});
