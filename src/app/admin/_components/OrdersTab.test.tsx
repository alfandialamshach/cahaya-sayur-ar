import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useState } from 'react';
import type { OrderRecord } from '@/src/types/order';
import type { InvoiceData } from '@/src/types/invoice';

const update = vi.fn();
const del = vi.fn();
vi.mock('@/src/services/api', () => ({
  adminUpdateOrderStatus: (...a: unknown[]) => update(...a),
  adminDeleteOrder: (...a: unknown[]) => del(...a),
}));

import OrdersTab from './OrdersTab';
import ConfirmHost from '@/src/components/ConfirmHost';
import { useToastStore } from '@/src/store/toastStore';

const rec = (id: string, status: OrderRecord['status'], whatsapp = '081211110001'): OrderRecord => ({
  id,
  type: 'checkout',
  createdAt: '2026-11-17T09:00:00+07:00',
  status,
  checkoutData: {
    fullName: 'Budi',
    whatsapp,
    items: [],
    grandTotal: 10000,
    shippingZoneName: 'Wangon',
    date: '17 November 2026',
  } as unknown as InvoiceData,
});

function Harness({ initial }: { initial: OrderRecord[] }) {
  const [orders, setOrders] = useState(initial);
  return (
    <>
      <OrdersTab orders={orders} setOrders={setOrders} />
      <ConfirmHost />
    </>
  );
}

const statusSelect = (id: string) => screen.getByLabelText(`Status pesanan ${id}`) as HTMLSelectElement;
const lastToast = () => useToastStore.getState().toasts.at(-1)?.message;

describe('OrdersTab', () => {
  beforeEach(() => {
    update.mockReset();
    del.mockReset();
    useToastStore.setState({ toasts: [] });
  });

  it('status akhir terkunci dan hanya menampilkan dirinya sendiri', () => {
    render(<Harness initial={[rec('A', 'SELESAI'), rec('B', 'DIPROSES')]} />);
    expect(statusSelect('A').disabled).toBe(true);
    expect([...statusSelect('A').options].map((o) => o.value)).toEqual(['SELESAI']);
    // DIPROSES tidak bisa kembali ke PENDING
    expect([...statusSelect('B').options].map((o) => o.value)).toEqual(['DIPROSES', 'SELESAI', 'DIBATALKAN']);
  });

  it('server menolak perubahan: tampilan tetap di status lama dan ada pesan galat dari server', async () => {
    update.mockRejectedValue(new Error('perpindahan status tidak diizinkan'));
    render(<Harness initial={[rec('A', 'PENDING')]} />);
    fireEvent.change(statusSelect('A'), { target: { value: 'DIPROSES' } });
    await waitFor(() => expect(lastToast()).toBe('perpindahan status tidak diizinkan'));
    expect(statusSelect('A').value).toBe('PENDING');
  });

  it('DIPROSES tanpa konfirmasi; DIBATALKAN meminta konfirmasi, Batal tidak memanggil server', async () => {
    update.mockResolvedValue(undefined);
    render(<Harness initial={[rec('A', 'PENDING'), rec('B', 'PENDING')]} />);

    fireEvent.change(statusSelect('A'), { target: { value: 'DIPROSES' } });
    await waitFor(() => expect(update).toHaveBeenCalledWith('A', 'checkout', 'DIPROSES'));
    expect(screen.queryByRole('alertdialog')).toBeNull();

    update.mockClear();
    fireEvent.change(statusSelect('B'), { target: { value: 'DIBATALKAN' } });
    expect(await screen.findByRole('alertdialog')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Batal' }));
    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    expect(update).not.toHaveBeenCalled();
    expect(statusSelect('B').value).toBe('PENDING');

    fireEvent.change(statusSelect('B'), { target: { value: 'DIBATALKAN' } });
    fireEvent.click(await screen.findByRole('button', { name: 'Ya, batalkan' }));
    await waitFor(() => expect(update).toHaveBeenCalledWith('B', 'checkout', 'DIBATALKAN'));
    await waitFor(() => expect(statusSelect('B').value).toBe('DIBATALKAN'));
  });

  it('hapus: tanya dulu, toast sukses hanya setelah server berhasil', async () => {
    del.mockRejectedValue(new Error('gagal hapus'));
    render(<Harness initial={[rec('A', 'PENDING')]} />);
    fireEvent.click(screen.getByTitle('Hapus Pesanan'));
    fireEvent.click(await screen.findByRole('button', { name: 'Ya, hapus' }));
    await waitFor(() => expect(lastToast()).toBe('gagal hapus'));
    expect(screen.getByText('A')).toBeTruthy(); // baris tetap ada
    expect(useToastStore.getState().toasts.some((t) => /dihapus/.test(t.message))).toBe(false);
  });

  it('pesanan checkout SELESAI tidak bisa dihapus; yang lain bisa', () => {
    render(<Harness initial={[rec('A', 'SELESAI'), rec('B', 'PENDING')]} />);
    const buttons = screen.getAllByRole('button', {
      name: /Hapus Pesanan|SELESAI tidak bisa dihapus/,
    }) as HTMLButtonElement[];
    expect(buttons.map((b) => b.disabled)).toEqual([true, false]);
  });

  it('tautan WhatsApp benar untuk format 0812…, 62812…, dan +62812…', () => {
    render(
      <Harness
        initial={[
          rec('A', 'PENDING', '081211110001'),
          rec('B', 'PENDING', '6281211110003'),
          rec('C', 'PENDING', '+6281211110002'),
        ]}
      />,
    );
    const hrefs = screen.getAllByTitle('Hubungi via WhatsApp').map((a) => (a as HTMLAnchorElement).href.split('?')[0]);
    expect(hrefs).toEqual([
      'https://wa.me/6281211110001',
      'https://wa.me/6281211110003',
      'https://wa.me/6281211110002',
    ]);
  });

  it('menampilkan tanggal terformat, bukan ISO mentah', () => {
    render(<Harness initial={[rec('A', 'PENDING')]} />);
    expect(screen.getByText('17 November 2026')).toBeTruthy();
    expect(screen.queryByText(/T09:00:00/)).toBeNull();
  });
});
