import Link from 'next/link';
import { CheckCircle2, Sparkles, Printer, PhoneCall, Search } from 'lucide-react';
import Button from '@/src/components/Button';
import { formatRupiah } from '@/src/utils/format';
import type { InvoiceData } from '@/src/types/invoice';
import { buildWhatsappUrl } from '../whatsapp';

export default function OrderSuccessModal({ invoice, onPrint }: { invoice: InvoiceData; onPrint: () => void }) {
  return (
    // Overlay bisa di-scroll: di layar pendek kartu lebih tinggi dari layar dan tombol bawah harus tetap terjangkau.
    <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-md overflow-y-auto">
      <div className="min-h-full flex items-center justify-center p-4">
        <div className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-8 space-y-6 text-center shadow-2xl relative border border-emerald-100 animate-in fade-in zoom-in duration-300">
          <div className="w-16 h-16 bg-emerald-100 text-emerald-700 rounded-full flex items-center justify-center mx-auto shadow-md">
            <CheckCircle2 className="w-10 h-10" />
          </div>

          <div className="space-y-2">
            <div className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 bg-emerald-50 px-3 py-1 rounded-full">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Transaksi Berhasil</span>
            </div>
            <h2 className="text-2xl font-black text-slate-900">Pesanan Berhasil Dibuat!</h2>
            <p className="text-xs text-slate-500">Nomor Referensi Pesanan Anda:</p>
            <div className="bg-slate-100 text-slate-900 font-mono font-black text-lg py-2 rounded-xl tracking-wider select-all border border-slate-200">
              {invoice.orderId}
            </div>
          </div>

          <div className="bg-emerald-50/70 rounded-2xl p-4 text-left text-xs text-slate-700 space-y-2 border border-emerald-100">
            <div className="flex justify-between">
              <span>Penerima:</span>
              <strong className="text-slate-900">{invoice.fullName}</strong>
            </div>
            <div className="flex justify-between">
              <span>Alamat:</span>
              <strong className="text-slate-900">
                {invoice.subDistrict}, {invoice.city}
              </strong>
            </div>
            <div className="flex justify-between">
              <span>Wilayah Pengiriman:</span>
              <strong className="text-slate-900">{invoice.shippingZoneName}</strong>
            </div>
            <div className="flex justify-between">
              <span>Status Ongkir:</span>
              <strong className="text-emerald-800">
                {invoice.netShippingFee === 0 ? 'Gratis Ongkir' : `Ongkir ${formatRupiah(invoice.netShippingFee)}`}
              </strong>
            </div>
            <div className="flex justify-between">
              <span>Waktu Kirim:</span>
              <strong className="text-emerald-800 font-extrabold text-right">{invoice.deliveryTime}</strong>
            </div>
            <div className="flex justify-between">
              <span>Metode Bayar:</span>
              <strong className="text-slate-900 uppercase">{invoice.paymentMethod}</strong>
            </div>
            <div className="flex justify-between border-t border-emerald-200/60 pt-2 font-bold text-emerald-800 text-sm">
              <span>Total Tagihan:</span>
              <span>{formatRupiah(invoice.grandTotal)}</span>
            </div>
          </div>

          <div className="space-y-3 pt-2">
            <button
              type="button"
              onClick={onPrint}
              className="w-full inline-flex items-center justify-center gap-2 bg-slate-900 hover:bg-slate-800 text-amber-300 font-extrabold py-3.5 px-6 rounded-xl shadow-md text-sm transition-all cursor-pointer border border-slate-800"
            >
              <Printer className="w-5 h-5 text-amber-400" />
              <span>Cetak Nota Pembelian / Download PDF</span>
            </button>

            <a
              href={buildWhatsappUrl(invoice)}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full inline-flex items-center justify-center gap-2 bg-emerald-700 hover:bg-emerald-800 text-white font-extrabold py-3.5 px-6 rounded-xl shadow-lg shadow-emerald-600/30 text-sm transition-all"
            >
              <PhoneCall className="w-5 h-5" />
              <span>Konfirmasi via WhatsApp</span>
            </a>

            <Link
              href={`/lacak?id=${encodeURIComponent(invoice.orderId)}`}
              className="w-full inline-flex items-center justify-center gap-2 border-2 border-emerald-600 text-emerald-700 hover:bg-emerald-50 font-extrabold py-3 px-6 rounded-xl text-sm transition-all"
            >
              <Search className="w-5 h-5" />
              <span>Lacak Pesanan Ini</span>
            </Link>

            <Link href="/" className="block">
              <Button variant="ghost" size="md" fullWidth>
                Kembali ke Beranda
              </Button>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
