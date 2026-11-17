import { describe, expect, it } from 'vitest';
import { buildWhatsappUrl } from './whatsapp';
import type { InvoiceData } from '@/src/types/invoice';

const invoice = (over: Partial<InvoiceData> = {}): InvoiceData => ({
  orderId: 'CS-AR-ABC123',
  date: '2026-01-01',
  fullName: 'Budi & Ani',
  whatsapp: '081329990699',
  address: 'Jl. Mawar #5',
  subDistrict: 'Wangon',
  city: 'Kabupaten Banyumas',
  deliveryTime: 'Subuh Segar (05:30 - 07:00 WIB)',
  paymentMethod: 'QRIS',
  items: [{ name: 'Bayam & Kangkung', unit: 'ikat', price: 5000, quantity: 2 }],
  subtotal: 10000,
  shippingZoneName: 'Wangon Kota',
  baseShippingFee: 10000,
  freeShippingSubsidy: 10000,
  netShippingFee: 0,
  grandTotal: 10000,
  ...over,
});

const decode = (url: string) => decodeURIComponent(url.split('?text=')[1]);

describe('buildWhatsappUrl', () => {
  it('mengarah ke nomor admin dan karakter khusus (&, #) tidak memutus pesan', () => {
    const url = buildWhatsappUrl(invoice());
    expect(url.startsWith('https://wa.me/6281329990699?text=')).toBe(true);
    expect(url.split('?text=')[1]).not.toMatch(/[&# ]/);
    const text = decode(url);
    expect(text).toContain('*Nama:* Budi & Ani');
    expect(text).toContain('Jl. Mawar #5, Kec. Wangon');
    expect(text).toContain('• Bayam & Kangkung (2x)');
  });

  it('ongkir gratis vs berbayar', () => {
    expect(decode(buildWhatsappUrl(invoice()))).toContain('*Ongkos Kirim:* 100% GRATIS ONGKIR');
    expect(decode(buildWhatsappUrl(invoice({ netShippingFee: 5000 })))).toMatch(/\*Ongkos Kirim:\* Ongkir Rp\s?5\.000/);
  });
});
