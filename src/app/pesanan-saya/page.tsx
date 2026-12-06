'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import SafeImage from '@/src/components/SafeImage';
import { useCustomerAuthStore } from '@/src/store/customerAuthStore';
import { useCartStore } from '@/src/store/cartStore';
import { useToastStore } from '@/src/store/toastStore';
import { availableStock } from '@/src/utils/stock';
import { ORDER_STATUS_LABELS, type OrderRecord } from '@/src/types/order';
import { formatRupiah } from '@/src/utils/format';
import { canPayOnline } from '@/src/utils/payment';
import { fetchMyOrders, fetchProductsFromBackend, startDokuPayment } from '@/src/services/api';
import { useHydrated } from '@/src/hooks/useHydrated';
import SubscriptionPanel from './_components/SubscriptionPanel';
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
  Sparkles,
  RefreshCw,
  CreditCard,
} from 'lucide-react';

export default function PesananSayaPage() {
  const isHydrated = useHydrated();
  const { customer, isAuthenticated } = useCustomerAuthStore();
  const [customerOrders, setCustomerOrders] = useState<OrderRecord[]>([]);
  const [loadState, setLoadState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [selectedInvoice, setSelectedInvoice] = useState<InvoiceData | null>(null);
  const [isInvoiceOpen, setIsInvoiceOpen] = useState(false);
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);
  const router = useRouter();
  const addItem = useCartStore((s) => s.addItem);
  const showToast = useToastStore((s) => s.showToast);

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

  // Isi keranjang dari pesanan lama memakai harga & stok terbaru; produk yang hilang/habis dilewati.
  const handleReorder = useCallback(
    async (order: OrderRecord) => {
      const items = order.checkoutData?.items ?? [];
      setBusyOrderId(order.id);
      try {
        const products = await fetchProductsFromBackend();
        const byId = new Map(products.map((p) => [p.id, p]));
        let added = 0;
        let skipped = 0;
        for (const item of items) {
          const product = item.productId ? byId.get(item.productId) : undefined;
          const variant = item.variantId ? product?.variants?.find((v) => v.id === item.variantId) : undefined;
          if (!product || (item.variantId && !variant)) {
            skipped++;
            continue;
          }
          const stock = availableStock(product, variant);
          if (stock < 1) {
            skipped++;
            continue;
          }
          addItem(product, Math.min(item.quantity, stock), variant);
          added++;
        }
        if (added === 0) {
          showToast('Produk pada pesanan ini sudah tidak tersedia.', 'warning');
          return;
        }
        showToast(
          skipped > 0 ? `${added} produk masuk keranjang, ${skipped} tidak tersedia.` : 'Semua produk masuk keranjang.',
          skipped > 0 ? 'warning' : 'success',
        );
        router.push('/keranjang');
      } catch {
        showToast('Gagal memuat produk. Coba lagi.', 'error');
      } finally {
        setBusyOrderId(null);
      }
    },
    [addItem, router, showToast],
  );

  // Tautan pengingat langganan (/pesanan-saya?pesan-lagi=<id>): isi keranjang dari pesanan itu sekali saja.
  const reorderHandled = useRef(false);
  useEffect(() => {
    if (loadState !== 'ready' || reorderHandled.current) return;
    const id = new URLSearchParams(window.location.search).get('pesan-lagi');
    if (!id) return;
    reorderHandled.current = true;
    const order = customerOrders.find((o) => o.id === id && o.type === 'checkout');
    // eslint-disable-next-line react-hooks/set-state-in-effect -- sekali saja, dari tautan pengingat WA
    if (order) void handleReorder(order);
    else showToast('Pesanan langganan tidak ditemukan di akun ini.', 'warning');
  }, [loadState, customerOrders, handleReorder, showToast]);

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
            {ORDER_STATUS_LABELS.PENDING}
          </span>
        );
      case 'DIPROSES':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-blue-100 text-blue-800 border border-blue-300">
            <Truck className="w-3.5 h-3.5" />
            {ORDER_STATUS_LABELS.DIPROSES}
          </span>
        );
      case 'SELESAI':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
            <CheckCircle2 className="w-3.5 h-3.5" />
            {ORDER_STATUS_LABELS.SELESAI}
          </span>
        );
      case 'DIBATALKAN':
        return (
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-rose-100 text-rose-800 border border-rose-300">
            <XCircle className="w-3.5 h-3.5" />
            {ORDER_STATUS_LABELS.DIBATALKAN}
          </span>
        );
    }
  };

  const handlePay = async (order: OrderRecord) => {
    if (!order.checkoutData) return;
    setBusyOrderId(order.id);
    try {
      window.location.assign(await startDokuPayment(order.id, order.checkoutData.whatsapp));
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal membuka halaman pembayaran.', 'error');
      setBusyOrderId(null);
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
          <Link href="/" className="hover:text-emerald-700">
            Beranda
          </Link>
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
                Masuk dengan akun Anda untuk melihat status kirim sayur hari ini, cetak invoice nota, dan kemudahan
                belanja selanjutnya.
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
                      Akun Terdaftar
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

            {loadState === 'ready' && <SubscriptionPanel orders={customerOrders} />}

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
                <div
                  role="status"
                  className="bg-white rounded-3xl p-10 text-center border border-slate-200 text-sm font-semibold text-slate-500"
                >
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
                    Pesanan yang dibuat saat Anda masuk akan muncul di sini. Pesanan tanpa akun bisa dilacak lewat menu
                    Lacak Pesanan.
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
                            <span className="text-xs text-slate-500 font-medium">{data.date}</span>
                          </div>
                          <div className="flex flex-wrap items-center gap-2">
                            {data.paymentStatus === 'PAID' && (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-600 text-white">
                                <CheckCircle2 className="w-3 h-3" />
                                Lunas
                              </span>
                            )}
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
                                  {formatRupiah(item.price * item.quantity)}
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
                              Waktu Antar: <strong className="text-slate-700">{data.deliveryTime}</strong> | Pembayaran:{' '}
                              <strong className="text-slate-700 uppercase">{data.paymentMethod}</strong>
                            </div>
                            <div className="text-base font-black text-emerald-700 font-mono">
                              Total: {formatRupiah(data.grandTotal)}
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

                            {order.type === 'checkout' &&
                              canPayOnline(data.paymentMethod, data.paymentStatus, order.status) && (
                                <button
                                  type="button"
                                  onClick={() => void handlePay(order)}
                                  disabled={busyOrderId === order.id}
                                  className="px-3.5 py-2 rounded-xl text-xs font-bold bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white transition-colors flex items-center gap-1.5 cursor-pointer"
                                >
                                  <CreditCard className="w-3.5 h-3.5" />
                                  <span>Bayar Sekarang</span>
                                </button>
                              )}

                            {order.type === 'checkout' && (
                              <button
                                type="button"
                                onClick={() => void handleReorder(order)}
                                disabled={busyOrderId === order.id}
                                className="px-3.5 py-2 rounded-xl text-xs font-bold bg-amber-400 hover:bg-amber-300 disabled:opacity-60 text-slate-950 transition-colors flex items-center gap-1.5 cursor-pointer"
                              >
                                <RefreshCw className="w-3.5 h-3.5" />
                                <span>{busyOrderId === order.id ? 'Memuat...' : 'Pesan Ulang'}</span>
                              </button>
                            )}

                            <a
                              href={storeWhatsappUrl(
                                `Halo Admin Cahaya Sayur AR, saya ingin menanyakan pesanan dengan nomor ${order.id}. Terima kasih!`,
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

      {/* Invoice Modal Preview */}
      {selectedInvoice && (
        <InvoiceModal isOpen={isInvoiceOpen} onClose={() => setIsInvoiceOpen(false)} invoice={selectedInvoice} />
      )}
    </div>
  );
}
