import type { InvoiceData } from '@/src/types/invoice';
import { formatRupiah } from '@/src/utils/format';
import { storeWhatsappUrl } from '@/src/utils/contact';

/** Tautan wa.me berisi ringkasan pesanan (semua nilai dari nota yang dikonfirmasi server). */
export function buildWhatsappUrl(inv: InvoiceData): string {
  const shipping = inv.netShippingFee === 0 ? '100% GRATIS ONGKIR' : `Ongkir ${formatRupiah(inv.netShippingFee)}`;
  const items = inv.items
    .map((i) => `• ${i.name} (${i.quantity}x) = ${formatRupiah(i.price * i.quantity)}`)
    .join('\n');

  const text =
    'Halo Admin Cahaya Sayur AR! Saya telah membuat pesanan baru.\n\n' +
    `*No Pesanan:* ${inv.orderId}\n` +
    `*Nama:* ${inv.fullName}\n` +
    `*No WA:* ${inv.whatsapp}\n` +
    `*Alamat:* ${inv.address}, Kec. ${inv.subDistrict}, ${inv.city}\n` +
    `*Wilayah Pengiriman:* ${inv.shippingZoneName}\n` +
    `*Waktu Pengiriman:* ${inv.deliveryTime}\n` +
    `*Metode Pembayaran:* ${inv.paymentMethod}\n` +
    `*Ongkos Kirim:* ${shipping}\n\n` +
    (items ? `*Rincian Barang:*\n${items}\n\n` : '') +
    `*Total Bayar:* ${formatRupiah(inv.grandTotal)}\n\n` +
    'Mohon diproses dan dikirimkan. Terima kasih!';

  return storeWhatsappUrl(text);
}
