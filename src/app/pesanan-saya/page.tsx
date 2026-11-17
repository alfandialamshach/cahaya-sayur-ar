'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import SafeImage from '@/src/components/SafeImage';
import { useCustomerAuthStore } from '@/src/store/customerAuthStore';
import type { OrderRecord } from '@/src/types/order';
import { fetchMyOrders } from '@/src/services/api';
import { useHydrated } from '@/src/hooks/useHydrated';
import GoogleAuthModal from '@/src/components/GoogleAuthModal';
import InvoiceModal, { InvoiceData } from '@/src/components/InvoiceModal';
import { storeWhatsappUrl } from '@/src/utils/contact';
import { 
  Package, 
  Clock, 
  CheckCircle2, 
  Truck, 
  XCircle, 
  ShoppingBag, 
  ArrowRight, 
  FileText, 
  PhoneCall, 
  Search,
  Sparkles
} from 'lucide-react';

export default function PesananSayaPage() {
  const isHydrated = useHydrated();
  const { customer, isAuthenticated } = useCustomerAuthStore();
  const [customerOrders, setCustomerOrders] = useState<OrderRecord[]>([]);
  const [loadState, setLoadState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [isGoogleModalOpen, setIsGoogleModalOpen] = useState(false);
  const [selectedInvoice, setSelectedInvoice] = useState<InvoiceData | null>(null);
  const [isInvoiceOpen, setIsInvoiceOpen] = useState(false);

  // Riwayat dimuat dari server untuk akun yang sedang masuk; tidak ada data pesanan di browser.
  const loadOrders = useCallback(async () => {
    setLoadState('loading');
    try {
      setCustomerOrders(await fetchMyOrders());
      setLoadState('ready');
    } catch {
      setLoadState('error');
    }
  }, []);

  useEffect(() => {
    if (isHydrated && isAuthenticated) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      void loadOrders();
    }
  }, [isHydrated, isAuthenticated, loadOrders]);

  if (!isHydrated) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center text-slate-500 font-semibold">
        Memuat riwayat pesanan...
      </div>
    );
  }

  const getStatusBadge = (status: OrderRecord['status']) => {
    switch (status) {
      case 'PENDING':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-800 border border-amber-300">
            <Clock className="w-3.5 h-3.5" />
            Menunggu Konfirmasi
          </span>
        );
      case 'DIPROSES':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-blue-100 text-blue-800 border border-blue-300">
            <Truck className="w-3.5 h-3.5" />
            Sedang Disiapkan / Diantar Kurir
          </span>
        );
      case 'SELESAI':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
            <CheckCircle2 className="w-3.5 h-3.5" />
            Selesai Diterima
          </span>
        );
      case 'DIBATALKAN':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-rose-100 text-rose-800 border border-rose-300">
            <XCircle className="w-3.5 h-3.5" />
            Dibatalkan
          </span>
        );
    }
  };

  const handleOpenInvoice = (order: OrderRecord) => {
    if (order.checkoutData) {
      setSelectedInvoice(order.checkoutData);
      setIsInvoiceOpen(true);
    }
  };

  return (
    <div className="bg-slate-50 min-h-screen py-10">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Breadcrumb */}
        <nav aria-label="Jejak halaman" className="flex items-center gap-2 text-xs text-slate-500 mb-6 font-medium">
          <Link href="/" className="hover:text-emerald-700">Beranda</Link>
          <span>/</span>
          <span className="text-slate-900 font-bold">Pesanan Saya</span>
        </nav>

        {/* Case 1: NOT LOGGED IN */}
        {!isAuthenticated || !customer ? (
          <div className="bg-white rounded-3xl p-8 sm:p-12 text-center shadow-sm border border-slate-200 max-w-xl mx-auto space-y-6">
            <div className="w-20 h-20 bg-emerald-50 rounded-3xl mx-auto flex items-center justify-center text-emerald-700 shadow-inner">
              <Package className="w-10 h-10" />
            </div>

            <div className="space-y-2">
              <h1 className="text-2xl font-black text-slate-900">Masuk untuk Melihat Riwayat Pesanan</h1>
              <p className="text-sm text-slate-600 leading-relaxed">
                Gunakan Akun Google Anda untuk melihat status kirim sayur hari ini, cetak invoice nota, dan kemudahan belanja selanjutnya.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
              <Link
                href="/login"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-emerald-700 hover:bg-emerald-800 text-white font-bold py-3.5 px-6 rounded-2xl shadow-md transition-all cursor-pointer text-sm"
              >
                <span>Masuk dengan Email / No. HP</span>
                <ArrowRight className="w-4 h-4" />
              </Link>

              <button
                type="button"
                onClick={() => setIsGoogleModalOpen(true)}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 bg-white hover:bg-slate-50 text-slate-800 font-bold py-3.5 px-6 rounded-2xl border-2 border-slate-200 hover:border-emerald-500 shadow-sm transition-all cursor-pointer text-sm"
              >
                <svg viewBox="0 0 24 24" className="w-4 h-4 shrink-0">
                  <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                  <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                  <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                  <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                </svg>
                <span>Akun Google</span>
              </button>
            </div>

            <div className="pt-4 border-t border-slate-100 flex items-center justify-center gap-2 text-xs text-slate-500">
              <Search className="w-4 h-4 text-emerald-700" />
              <span>Sudah punya Order ID tanpa akun?</span>
              <Link href="/lacak" className="text-emerald-700 font-bold hover:underline">
                Lacak di sini &rarr;
              </Link>
            </div>
          </div>
        ) : (
          /* Case 2: LOGGED IN */
          <div className="space-y-8">
            {/* Customer Profile Banner */}
            <div className="bg-gradient-to-r from-emerald-800 to-teal-900 rounded-3xl p-6 sm:p-8 text-white shadow-lg flex flex-col sm:flex-row items-center justify-between gap-6">
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 rounded-2xl overflow-hidden border-2 border-emerald-400 bg-white shadow-md shrink-0">
                  {customer.avatar ? (
                    <SafeImage
                      src={customer.avatar}
                      alt={customer.fullName}
                      width={64}
                      height={64}
                      className="object-cover w-full h-full"
                      unoptimized
                    />
                  ) : (
                    <div className="w-full h-full bg-emerald-700 text-white text-2xl font-black flex items-center justify-center">
                      {customer.fullName.charAt(0).toUpperCase()}
                    </div>
                  )}
                </div>
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider bg-emerald-500/30 text-emerald-200 px-2.5 py-0.5 rounded-full border border-emerald-400/30 flex items-center gap-1">
                      <Sparkles className="w-3 h-3 text-amber-300" />
                      {customer?.googleId ? 'Akun Google Terverifikasi' : 'Akun Terdaftar'}
                    </span>
                  </div>
                  <h1 className="text-2xl font-black">{customer.fullName}</h1>
                  <p className="text-xs text-emerald-200">{customer.email}</p>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <Link
                  href="/produk"
                  className="bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black px-4 py-2.5 rounded-xl shadow transition-colors flex items-center gap-1.5"
                >
                  <ShoppingBag className="w-4 h-4" />
                  <span>Belanja Lagi</span>
                </Link>
              </div>
            </div>

            {/* Orders Section */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-xl font-black text-slate-900">Daftar Pesanan Belanja</h2>
                  <p className="text-xs text-slate-500">Semua pesanan sayur segar Anda yang tercatat di toko</p>
                </div>
                <span className="text-xs font-bold text-slate-500 bg-white px-3 py-1.5 whitespace-nowrap shrink-0 rounded-xl border border-slate-200 shadow-sm">
                  {loadState === 'ready' ? customerOrders.length : '–'} Pesanan
                </span>
              </div>

              {loadState === 'loading' ? (
                <div role="status" className="bg-white rounded-3xl p-10 text-center border border-slate-200 text-sm font-semibold text-slate-500">
                  Memuat riwayat pesanan...
                </div>
              ) : loadState === 'error' ? (
                <div role="alert" className="bg-white rounded-3xl p-10 text-center border border-rose-200 space-y-3">
                  <h3 className="text-base font-bold text-slate-800">Riwayat Pesanan Gagal Dimuat</h3>
                  <p className="text-xs text-slate-500">Periksa koneksi internet Anda lalu coba lagi.</p>
                  <button
                    type="button"
                    onClick={() => void loadOrders()}
                    className="inline-flex items-center gap-2 bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs px-5 py-3 rounded-xl shadow-md transition-all cursor-pointer"
                  >
                    Coba Lagi
                  </button>
                </div>
              ) : customerOrders.length === 0 ? (
                /* Empty state */
                <div className="bg-white rounded-3xl p-10 text-center border border-slate-200 space-y-4">
                  <div className="w-16 h-16 bg-emerald-50 rounded-2xl mx-auto flex items-center justify-center text-emerald-700">
                    <ShoppingBag className="w-8 h-8" />
                  </div>
                  <h3 className="text-base font-bold text-slate-800">Belum Ada Riwayat Pesanan</h3>
                  <p className="text-xs text-slate-500 max-w-sm mx-auto">
                    Pesanan yang dibuat saat Anda masuk akan muncul di sini. Pesanan tanpa akun bisa dilacak lewat menu Lacak Pesanan.
                  </p>
                  <Link
                    href="/produk"
                    className="inline-flex items-center gap-2 bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs px-5 py-3 rounded-xl shadow-md transition-all"
                  >
                    <span>Mulai Belanja Sayuran</span>
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                </div>
              ) : (
                /* List of Orders */
                <div className="space-y-4">
                  {customerOrders.map((order) => {
                    const data = order.checkoutData;
                    if (!data) return null;
                    return (
                      <div
                        key={order.id}
                        className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200 shadow-sm hover:shadow-md transition-all space-y-4"
                      >
                        {/* Top Bar of Card */}
                        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
                          <div className="flex items-center gap-3">
                            <span className="font-mono font-black text-sm text-slate-900 bg-slate-100 px-3 py-1 rounded-xl">
                              {order.id}
                            </span>
                            <span className="text-xs text-slate-500 font-medium">
                              {data.date}
                            </span>
                          </div>
                          <div>
                            {getStatusBadge(order.status)}
                          </div>
                        </div>

                        {/* Items Preview */}
                        <div className="space-y-2">
                          <div className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                            Rincian Produk Belanja:
                          </div>
                          <div className="divide-y divide-slate-100">
                            {data.items.slice(0, 3).map((item, idx) => (
                              <div key={idx} className="py-1.5 flex items-center justify-between text-xs">
                                <span className="font-semibold text-slate-800">
                                  {item.name} ({item.quantity} {item.unit})
                                </span>
                                <span className="font-bold text-slate-900 font-mono">
                                  Rp {(item.price * item.quantity).toLocaleString('id-ID')}
                                </span>
                              </div>
                            ))}
                            {data.items.length > 3 && (
                              <div className="pt-1 text-[11px] text-slate-500 italic">
                                + {data.items.length - 3} produk segar lainnya...
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Order Summary & Actions */}
                        <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-4">
                          <div>
                            <div className="text-[11px] text-slate-500 font-medium">
                              Waktu Antar: <strong className="text-slate-700">{data.deliveryTime}</strong> | Pembayaran: <strong className="text-slate-700 uppercase">{data.paymentMethod}</strong>
                            </div>
                            <div className="text-base font-black text-emerald-700 font-mono">
                              Total: Rp {data.grandTotal.toLocaleString('id-ID')}
                            </div>
                          </div>

                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => handleOpenInvoice(order)}
                              className="px-3.5 py-2 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 transition-colors flex items-center gap-1.5 cursor-pointer"
                            >
                              <FileText className="w-3.5 h-3.5" />
                              <span>Lihat Nota / Invoice</span>
                            </button>

                            <a
                              href={storeWhatsappUrl(
                                `Halo Admin Cahaya Sayur AR, saya ingin menanyakan pesanan dengan nomor ${order.id}. Terima kasih!`
                              )}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="px-3.5 py-2 rounded-xl text-xs font-bold bg-emerald-700 hover:bg-emerald-800 text-white transition-colors flex items-center gap-1.5 shadow-sm"
                            >
                              <PhoneCall className="w-3.5 h-3.5" />
                              <span>Bantuan CS</span>
                            </a>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Google Login Modal */}
      <GoogleAuthModal
        isOpen={isGoogleModalOpen}
        onClose={() => setIsGoogleModalOpen(false)}
      />

      {/* Invoice Modal Preview */}
      {selectedInvoice && (
        <InvoiceModal
          isOpen={isInvoiceOpen}
          onClose={() => setIsInvoiceOpen(false)}
          invoice={selectedInvoice}
        />
      )}
    </div>
  );
}

