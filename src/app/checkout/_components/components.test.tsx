import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import DeliverySlotPicker from './DeliverySlotPicker';
import PaymentMethodPicker from './PaymentMethodPicker';
import RecipientFormCard from './RecipientFormCard';
import OrderSummary from './OrderSummary';
import AccountBanner from './AccountBanner';
import { calculateShipping } from '@/src/utils/shipping';
import type { CartItem, Product } from '@/src/types/product';

const product = { id: 1, name: 'Bayam', price: 5000, category: 'sayuran' } as Product;
const items: CartItem[] = [{ product, quantity: 2 }];

describe('DeliverySlotPicker', () => {
  it('menandai slot terpilih dan memanggil onChange saat slot lain dipilih', () => {
    const onChange = vi.fn();
    render(<DeliverySlotPicker value="subuh" onChange={onChange} />);
    const radios = screen.getAllByRole('radio') as HTMLInputElement[];
    expect(radios.map((r) => r.checked)).toEqual([true, false, false]);
    fireEvent.click(radios[2]);
    expect(onChange).toHaveBeenCalledWith('sore');
  });
});

describe('PaymentMethodPicker', () => {
  it('memilih metode pembayaran', () => {
    const onChange = vi.fn();
    render(<PaymentMethodPicker value="qris" onChange={onChange} />);
    fireEvent.click(screen.getByLabelText(/COD/));
    expect(onChange).toHaveBeenCalledWith('cod');
  });
});

describe('RecipientFormCard', () => {
  it('melaporkan perubahan per bidang dan menampilkan info wilayah', () => {
    const onChange = vi.fn();
    const zone = calculateShipping(0, 'wangon-kota').zone;
    render(
      <RecipientFormCard
        form={{
          fullName: '',
          whatsapp: '',
          address: '',
          subDistrict: '',
          city: 'Kabupaten Banyumas',
          notes: '',
          zoneId: 'wangon-kota',
        }}
        errors={{}}
        onChange={onChange}
        zone={zone}
      />,
    );
    fireEvent.change(screen.getByPlaceholderText(/Budi Santoso/), { target: { value: 'Ani' } });
    expect(onChange).toHaveBeenCalledWith('fullName', 'Ani');
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'luar-area' } });
    expect(onChange).toHaveBeenCalledWith('zoneId', 'luar-area');
    expect(screen.getByText(new RegExp(zone.description))).toBeTruthy();
  });
});

describe('RecipientFormCard galat inline', () => {
  const zone = calculateShipping(0, 'wangon-kota').zone;
  const form = {
    fullName: '',
    whatsapp: '',
    address: '',
    subDistrict: '',
    city: 'Banyumas',
    notes: '',
    zoneId: 'wangon-kota',
  };

  it('menampilkan pesan di bawah bidang dan menghubungkannya lewat aria', () => {
    render(
      <RecipientFormCard
        form={form}
        errors={{ whatsapp: 'Nomor WhatsApp tidak valid.' }}
        onChange={vi.fn()}
        zone={zone}
      />,
    );
    const input = screen.getByLabelText(/Nomor WhatsApp/) as HTMLInputElement;
    expect(input.getAttribute('aria-invalid')).toBe('true');
    const msg = screen.getByRole('alert');
    expect(msg.textContent).toBe('Nomor WhatsApp tidak valid.');
    expect(input.getAttribute('aria-describedby')).toBe(msg.id);
  });

  it('tanpa galat: tidak ada pesan dan tidak ditandai tidak valid', () => {
    render(<RecipientFormCard form={form} errors={{}} onChange={vi.fn()} zone={zone} />);
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.getByLabelText(/Nama Lengkap/).getAttribute('aria-invalid')).toBeNull();
  });
});

describe('OrderSummary', () => {
  it('menampilkan GRATIS ONGKIR bila ongkir bersih nol, dan menonaktifkan tombol saat loading', () => {
    const shipping = calculateShipping(100000, 'wangon-kota');
    const { rerender } = render(
      <OrderSummary
        items={items}
        itemCount={2}
        subtotal={100000}
        shipping={shipping}
        grandTotal={100000}
        loading={false}
      />,
    );
    expect(screen.getByText('GRATIS ONGKIR')).toBeTruthy();
    expect((screen.getByRole('button') as HTMLButtonElement).disabled).toBe(false);
    rerender(
      <OrderSummary items={items} itemCount={2} subtotal={100000} shipping={shipping} grandTotal={100000} loading />,
    );
    expect((screen.getByRole('button') as HTMLButtonElement).disabled).toBe(true);
  });
});

describe('AccountBanner', () => {
  it('tamu melihat tautan Masuk / Daftar ke /login dan kembali ke checkout', () => {
    render(<AccountBanner customer={null} />);
    const link = screen.getByRole('link', { name: 'Masuk / Daftar' }) as HTMLAnchorElement;
    expect(link.getAttribute('href')).toBe('/login?redirect=/checkout');
    expect(screen.queryByText(/google/i)).toBeNull();
  });

  it('pembeli yang masuk melihat nama, email, dan tautan Pesanan Saya', () => {
    render(<AccountBanner customer={{ fullName: 'Siti', email: 'siti@example.com' }} />);
    expect(screen.getByText('Siti')).toBeTruthy();
    expect(screen.getByText('siti@example.com')).toBeTruthy();
    expect((screen.getByRole('link', { name: /Pesanan Saya/ }) as HTMLAnchorElement).getAttribute('href')).toBe(
      '/pesanan-saya',
    );
  });
});

describe('PaymentMethodPicker DOKU', () => {
  it('opsi DOKU hanya tampil bila diaktifkan server', () => {
    const { rerender } = render(<PaymentMethodPicker value="qris" onChange={() => {}} />);
    expect(screen.queryByLabelText(/DOKU/)).toBeNull();
    rerender(<PaymentMethodPicker value="qris" onChange={() => {}} dokuEnabled />);
    expect(screen.getByLabelText(/DOKU/)).toBeTruthy();
  });
});
