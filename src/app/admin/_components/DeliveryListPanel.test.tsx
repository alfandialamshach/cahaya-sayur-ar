import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import type { OrderRecord } from '@/src/types/order';
import type { InvoiceData } from '@/src/types/invoice';
import DeliveryListPanel from './DeliveryListPanel';

const evil = '<img src=x onerror="alert(1)">';
const orders = [
  {
    id: 'CS-AR-1',
    type: 'checkout',
    status: 'DIPROSES',
    createdAt: '',
    checkoutData: {
      fullName: evil,
      whatsapp: '0812',
      address: 'Jl. Mawar 1',
      subDistrict: 'Wangon',
      city: 'Banyumas',
      deliveryTime: 'Subuh',
      shippingZoneName: 'Zona A',
      paymentMethod: 'COD',
      grandTotal: 21500,
      items: [],
    } as unknown as InvoiceData,
  },
] as OrderRecord[];

describe('DeliveryListPanel', () => {
  it('menampilkan antaran dengan tautan Maps', () => {
    render(<DeliveryListPanel orders={orders} />);
    expect(screen.getByText(/1 pesanan DIPROSES/)).toBeTruthy();
    expect(screen.getByRole('link', { name: /Buka di Maps/ }).getAttribute('href')).toContain('Jl.%20Mawar%201');
  });

  it('halaman cetak memuat nama pembeli sebagai teks, bukan HTML', () => {
    const doc = document.implementation.createHTMLDocument('print');
    const print = vi.fn();
    vi.spyOn(window, 'open').mockReturnValue({ document: doc, print } as unknown as Window);
    render(<DeliveryListPanel orders={orders} />);
    fireEvent.click(screen.getByRole('button', { name: /Cetak/ }));
    expect(print).toHaveBeenCalled();
    expect(doc.querySelector('img')).toBeNull();
    expect(doc.body.textContent).toContain(evil);
  });

  it('kosong bila tidak ada pesanan DIPROSES', () => {
    render(<DeliveryListPanel orders={[]} />);
    expect(screen.getByText(/Belum ada pesanan DIPROSES/)).toBeTruthy();
  });
});
