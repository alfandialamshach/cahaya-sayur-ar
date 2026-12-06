import type { OrderRecord } from '@/src/types/order';

// Sel diawali = + - @ dibaca Excel sebagai rumus; awali tanda kutip agar tetap teks (CSV injection).
function cell(value: string | number | undefined): string {
  let s = value === undefined ? '' : String(value);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
}

export function ordersToCsv(orders: OrderRecord[]): string {
  const header = [
    'No. Nota',
    'Jenis',
    'Tanggal',
    'Status',
    'Nama',
    'WhatsApp',
    'Alamat',
    'Waktu Antar',
    'Pembayaran',
    'Subtotal',
    'Diskon',
    'Ongkir',
    'Total',
    'Produk',
  ];
  const rows = orders.map((o) => {
    if (o.type === 'hajatan' && o.hajatanData) {
      const h = o.hajatanData;
      return [
        o.id,
        'Hajatan',
        h.date,
        o.status,
        h.fullName,
        h.whatsapp,
        h.address,
        `${h.eventDate} ${h.eventTime}`,
        '',
        '',
        '',
        '',
        '',
        h.requestDetails,
      ];
    }
    const c = o.checkoutData;
    if (!c) return [o.id, 'Checkout', '', o.status];
    const items = c.items.map((i) => `${i.name} x${i.quantity} ${i.unit}`).join('; ');
    return [
      o.id,
      'Checkout',
      c.date,
      o.status,
      c.fullName,
      c.whatsapp,
      c.address,
      c.deliveryTime,
      c.paymentMethod,
      c.subtotal,
      c.discountAmount ?? 0,
      c.netShippingFee,
      c.grandTotal,
      items,
    ];
  });
  return [header, ...rows].map((r) => r.map(cell).join(',')).join('\r\n');
}

export function downloadCsv(filename: string, csv: string): void {
  // BOM agar Excel membaca UTF-8 dengan benar.
  const url = URL.createObjectURL(new Blob(['﻿', csv], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
