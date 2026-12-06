import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { OrderRecord } from '@/src/types/order';
import type { InvoiceData } from '@/src/types/invoice';
import PrepListPanel from './PrepListPanel';

const orders = [
  {
    id: 'A',
    type: 'checkout',
    status: 'PENDING',
    createdAt: '',
    checkoutData: {
      deliveryTime: 'Subuh',
      items: [{ productId: 1, name: 'Bayam', unit: 'ikat', price: 5000, quantity: 4 }],
    } as InvoiceData,
  },
] as OrderRecord[];

describe('PrepListPanel', () => {
  it('menampilkan total per barang dan menyalin teks rekap', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });
    render(<PrepListPanel orders={orders} />);
    expect(screen.getByText(/1 jenis barang dari 1 pesanan aktif/)).toBeTruthy();
    expect(screen.getByText('Bayam')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Salin teks/ }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(expect.stringContaining('- Bayam: 4 x ikat')));
  });

  it('memberi tahu bila tidak ada yang perlu disiapkan', () => {
    render(<PrepListPanel orders={[]} />);
    expect(screen.getByText(/Belum ada pesanan PENDING atau DIPROSES/)).toBeTruthy();
  });
});
