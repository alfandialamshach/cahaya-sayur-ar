'use client';

import { useState, useEffect, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { 
  Search, 
  Package, 
  Truck, 
  CheckCircle2, 
  Clock, 
  AlertCircle, 
  ArrowLeft, 
  PhoneCall, 
  MapPin, 
  Calendar,
  Sparkles,
  ShoppingBag
} from 'lucide-react';
import Button from '@/src/components/Button';

interface TrackedOrder {
  id: string;
  type: 'checkout' | 'hajatan';
  status: 'PENDING' | 'DIPROSES' | 'SELESAI' | 'DIBATALKAN';
  createdAt: string;
  fullName: string;
  whatsapp: string;
  address: string;
  deliveryTime?: string;
  paymentMethod?: string;
  subtotal?: number;
  grandTotal?: number;
  notes?: string;
  items?: Array<{ name: string; unit: string; price: number; quantity: number }>;
  // Hajatan specific
  eventType?: string;
  eventDate?: string;
  eventTime?: string;
  requestDetails?: string;
}

interface StoredOrderRecord {
  id?: string;
  type?: 'checkout' | 'hajatan';
  status?: 'PENDING' | 'DIPROSES' | 'SELESAI' | 'DIBATALKAN';
  createdAt?: string;
  checkoutData?: {
    fullName?: string;
    whatsapp?: string;
    address?: string;
    deliveryTime?: string;
    paymentMethod?: string;
    subtotal?: number;
    grandTotal?: number;
    notes?: string;
    items?: Array<{ name: string; unit: string; price: number; quantity: number; note?: string }>;
  };
  hajatanData?: {
    fullName?: string;
    whatsapp?: string;
    address?: string;
    eventType?: string;
    eventDate?: string;
    eventTime?: string;
    notes?: string;
    requestDetails?: string;
  };
}

function TrackingContent() {
  const searchParams = useSearchParams();
  const initialId = searchParams.get('id') || '';

  const [orderIdInput, setOrderIdInput] = useState(initialId);
  const [loading, setLoading] = useState(false);
  const [order, setOrder] = useState<TrackedOrder | null>(null);
  const [error, setError] = useState<string | null>(null);

  const fetchOrder = async (idToSearch: string) => {
    const cleanId = idToSearch.trim().toUpperCase();
    if (!cleanId) return;

    setLoading(true);
    setError(null);

    const isHajatan = cleanId.startsWith('HAJATAN');
    const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8080/api/v1';
    const endpoint = isHajatan ? `${apiUrl}/orders/hajatan/${cleanId}` : `${apiUrl}/orders/${cleanId}`;

    try {
      const res = await fetch(endpoint);
      if (res.ok) {
        const json = await res.json();
        const data = json.data;
        if (data) {
          setOrder({
            id: data.id,
            type: isHajatan ? 'hajatan' : 'checkout',
            status: data.status,
            createdAt: new Date(data.createdAt).toLocaleDateString('id-ID', {
              day: 'numeric',
              month: 'long',
              year: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
            }),
            fullName: data.fullName,
            whatsapp: data.whatsapp,
            address: data.address,
            deliveryTime: data.deliveryTime,
            paymentMethod: data.paymentMethod,
            subtotal: data.subtotal,
            grandTotal: data.grandTotal,
            notes: data.notes,
            items: data.items,
            eventType: data.eventType,
            eventDate: data.eventDate,
            eventTime: data.eventTime,
            requestDetails: data.requestDetails,
          });
          setLoading(false);
          return;
        }
      }
      throw new Error('Pesanan tidak ditemukan di database');
    } catch {
      // Fallback check from localStorage orderStore
      try {
        const local = localStorage.getItem('cahaya_admin_orders_store');
        if (local) {
          const parsed = JSON.parse(local);
          const localOrders: StoredOrderRecord[] = parsed.state?.orders || [];
          const found = localOrders.find((o) => o.id?.toUpperCase() === cleanId);
          if (found) {
            setOrder({
              id: found.id || cleanId,
              type: found.type || (isHajatan ? 'hajatan' : 'checkout'),
              status: found.status || 'DIPROSES',
              createdAt: found.createdAt || 'Hari ini',
              fullName: found.checkoutData?.fullName || found.hajatanData?.fullName || '',
              whatsapp: found.checkoutData?.whatsapp || found.hajatanData?.whatsapp || '',
              address: found.checkoutData?.address || found.hajatanData?.address || '',
              deliveryTime: found.checkoutData?.deliveryTime,
              paymentMethod: found.checkoutData?.paymentMethod,
              subtotal: found.checkoutData?.subtotal,
              grandTotal: found.checkoutData?.grandTotal,
              notes: found.checkoutData?.notes || found.hajatanData?.notes,
              items: found.checkoutData?.items,
              eventType: found.hajatanData?.eventType,
              eventDate: found.hajatanData?.eventDate,
              eventTime: found.hajatanData?.eventTime,
              requestDetails: found.hajatanData?.requestDetails,
            });
            setLoading(false);
            return;
          }
        }
      } catch (e) {
        console.error(e);
      }

      setError(`Pesanan dengan ID "${cleanId}" tidak ditemukan. Pastikan format ID sudah benar (contoh: CS-AR-XXXXXX atau HAJATAN-XXXXXX).`);
      setOrder(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialId) {
      const timer = setTimeout(() => {
        fetchOrder(initialId);
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [initialId]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchOrder(orderIdInput);
  };

  const formatRupiah = (amount?: number) => {
    if (amount === undefined) return 'Rp 0';
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      maximumFractionDigits: 0,
    }).format(amount);
  };

  const getStepStatus = (currentStatus: string, stepNumber: number) => {
    if (currentStatus === 'DIBATALKAN') return 'cancelled';
    switch (stepNumber) {
      case 1: // Dibuat
        return 'completed';
      case 2: // Diproses
        if (currentStatus === 'DIPROSES' || currentStatus === 'SELESAI') return 'completed';
        return 'active';
      case 3: // Selesai / Dikirim
        if (currentStatus === 'SELESAI') return 'completed';
        return 'pending';
      default:
        return 'pending';
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      {/* Top Header */}
      <div className="text-center space-y-3">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-emerald-700 transition-colors mb-2"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Kembali ke Toko</span>
        </Link>
        <div className="inline-flex items-center gap-2 text-xs font-black uppercase tracking-wider text-emerald-800 bg-emerald-100 px-3.5 py-1.5 rounded-full">
          <Truck className="w-4 h-4" />
          <span>Pelacakan Pesanan Real-Time</span>
        </div>
        <h1 className="text-3xl sm:text-4xl font-black text-slate-900 tracking-tight">
          Lacak Status Pesanan Sayur Anda
        </h1>
        <p className="text-sm text-slate-600 max-w-xl mx-auto">
          Pantau progres panen, pemilahan, penimbangan segar, dan pengantaran kurir Cahaya Sayur AR ke rumah Anda di wilayah Wangon &amp; sekitarnya.
        </p>
      </div>

      {/* Search Input Box */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-md">
        <form onSubmit={handleSearchSubmit} className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-5 h-5 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              required
              value={orderIdInput}
              onChange={(e) => setOrderIdInput(e.target.value)}
              placeholder="Masukkan ID Pesanan (contoh: CS-AR-048710)"
              className="w-full pl-12 pr-4 py-3.5 bg-slate-50 border border-slate-200 rounded-2xl text-slate-900 font-bold placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white text-base transition-all"
            />
          </div>
          <Button
            type="submit"
            disabled={loading}
            className="sm:w-auto w-full py-3.5 px-8 text-base shadow-emerald-700/20 shadow-lg"
          >
            {loading ? 'Mencari...' : 'Lacak Sekarang'}
          </Button>
        </form>
      </div>

      {/* Error State */}
      {error && (
        <div className="bg-rose-50 border border-rose-200 rounded-3xl p-6 text-center space-y-3">
          <AlertCircle className="w-10 h-10 text-rose-500 mx-auto" />
          <h3 className="font-extrabold text-rose-900 text-lg">Pesanan Tidak Ditemukan</h3>
          <p className="text-xs text-rose-700 max-w-md mx-auto">{error}</p>
        </div>
      )}

      {/* Order Details Display */}
      {order && (
        <div className="bg-white rounded-3xl border border-slate-200 shadow-xl overflow-hidden space-y-8 p-6 sm:p-8">
          
          {/* Header Bar */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-6">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="text-xs font-black uppercase text-emerald-800 bg-emerald-100 px-2.5 py-0.5 rounded-md">
                  {order.type === 'hajatan' ? '🎉 Pesanan Hajatan Borongan' : '🛒 Pesanan Belanja Toko'}
                </span>
                <span className="text-xs text-slate-400 font-bold">•</span>
                <span className="text-xs text-slate-500 font-medium">{order.createdAt}</span>
              </div>
              <h2 className="text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2">
                <span>{order.id}</span>
              </h2>
            </div>

            {/* Status Badge */}
            <div>
              {order.status === 'SELESAI' && (
                <div className="bg-emerald-100 border border-emerald-300 text-emerald-900 px-4 py-2 rounded-2xl flex items-center gap-2 font-black text-sm">
                  <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                  <span>SELESAI / SEDANG DIANTAR</span>
                </div>
              )}
              {order.status === 'DIPROSES' && (
                <div className="bg-blue-100 border border-blue-300 text-blue-900 px-4 py-2 rounded-2xl flex items-center gap-2 font-black text-sm">
                  <Sparkles className="w-5 h-5 text-blue-600 animate-spin" />
                  <span>SEDANG DIPACKING SEGAR</span>
                </div>
              )}
              {order.status === 'PENDING' && (
                <div className="bg-amber-100 border border-amber-300 text-amber-900 px-4 py-2 rounded-2xl flex items-center gap-2 font-black text-sm">
                  <Clock className="w-5 h-5 text-amber-600" />
                  <span>MENUNGGU KONFIRMASI / PANEN</span>
                </div>
              )}
              {order.status === 'DIBATALKAN' && (
                <div className="bg-rose-100 border border-rose-300 text-rose-900 px-4 py-2 rounded-2xl flex items-center gap-2 font-black text-sm">
                  <AlertCircle className="w-5 h-5 text-rose-600" />
                  <span>PESANAN DIBATALKAN</span>
                </div>
              )}
            </div>
          </div>

          {/* Timeline Visual Stepper */}
          <div className="py-2">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 relative">
              {/* Step 1 */}
              <div className="flex items-start gap-3.5 p-4 rounded-2xl bg-slate-50 border border-slate-200">
                <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-md">
                  <CheckCircle2 className="w-5 h-5" />
                </div>
                <div className="space-y-0.5">
                  <div className="text-xs font-bold text-slate-400">Langkah 1</div>
                  <div className="font-extrabold text-slate-900 text-sm">Pesanan Diterima</div>
                  <div className="text-[11px] text-slate-500">Tercatat di sistem database</div>
                </div>
              </div>

              {/* Step 2 */}
              <div className={`flex items-start gap-3.5 p-4 rounded-2xl border ${
                getStepStatus(order.status, 2) === 'completed' 
                  ? 'bg-blue-50 border-blue-200' 
                  : 'bg-slate-50 border-slate-200 opacity-60'
              }`}>
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 shadow-md ${
                  getStepStatus(order.status, 2) === 'completed'
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-300 text-slate-600'
                }`}>
                  <Package className="w-5 h-5" />
                </div>
                <div className="space-y-0.5">
                  <div className="text-xs font-bold text-slate-400">Langkah 2</div>
                  <div className="font-extrabold text-slate-900 text-sm">Dipilah &amp; Ditimbang</div>
                  <div className="text-[11px] text-slate-500">Kualitas segar disortir rapi</div>
                </div>
              </div>

              {/* Step 3 */}
              <div className={`flex items-start gap-3.5 p-4 rounded-2xl border ${
                getStepStatus(order.status, 3) === 'completed'
                  ? 'bg-emerald-50 border-emerald-200'
                  : 'bg-slate-50 border-slate-200 opacity-60'
              }`}>
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 shadow-md ${
                  getStepStatus(order.status, 3) === 'completed'
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-300 text-slate-600'
                }`}>
                  <Truck className="w-5 h-5" />
                </div>
                <div className="space-y-0.5">
                  <div className="text-xs font-bold text-slate-400">Langkah 3</div>
                  <div className="font-extrabold text-slate-900 text-sm">Diantar / Selesai</div>
                  <div className="text-[11px] text-slate-500">Kurir menuju alamat pengiriman</div>
                </div>
              </div>
            </div>
          </div>

          {/* Delivery & Customer Info */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-50 p-5 rounded-2xl border border-slate-200 text-xs">
            <div className="space-y-2">
              <div className="text-slate-400 font-bold uppercase tracking-wider text-[10px]">Data Penerima</div>
              <div className="font-extrabold text-slate-900 text-sm">{order.fullName}</div>
              <div className="flex items-center gap-1.5 text-slate-600">
                <MapPin className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{order.address}</span>
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-slate-400 font-bold uppercase tracking-wider text-[10px]">Jadwal &amp; Pembayaran</div>
              {order.deliveryTime && (
                <div className="flex items-center gap-1.5 font-bold text-slate-800">
                  <Clock className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>{order.deliveryTime}</span>
                </div>
              )}
              {order.eventDate && (
                <div className="flex items-center gap-1.5 font-bold text-slate-800">
                  <Calendar className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>Tanggal Acara: {order.eventDate} ({order.eventTime || '06:00'})</span>
                </div>
              )}
              {order.paymentMethod && (
                <div className="text-slate-600">
                  Metode: <span className="font-bold uppercase text-slate-900">{order.paymentMethod}</span>
                </div>
              )}
            </div>
          </div>

          {/* Items Table for Checkout Order */}
          {order.items && order.items.length > 0 && (
            <div className="space-y-3">
              <h3 className="font-extrabold text-slate-900 text-sm flex items-center gap-2">
                <ShoppingBag className="w-4 h-4 text-emerald-600" />
                <span>Rincian Sayuran &amp; Belanjaan:</span>
              </h3>
              <div className="border border-slate-200 rounded-2xl overflow-hidden divide-y divide-slate-100 text-xs">
                {order.items.map((item, idx) => (
                  <div key={idx} className="p-3.5 flex items-center justify-between gap-3 bg-white">
                    <div>
                      <div className="font-bold text-slate-900 text-sm">{item.name}</div>
                      <div className="text-slate-500 text-[11px]">{item.quantity} x {formatRupiah(item.price)} / {item.unit}</div>
                    </div>
                    <div className="font-extrabold text-slate-900 text-sm">
                      {formatRupiah(item.price * item.quantity)}
                    </div>
                  </div>
                ))}
              </div>

              {/* Total Summary */}
              {order.grandTotal !== undefined && (
                <div className="bg-emerald-50 border border-emerald-200 p-4 rounded-2xl flex items-center justify-between text-emerald-950 font-black">
                  <span>Grand Total Pembayaran</span>
                  <span className="text-lg text-emerald-700">{formatRupiah(order.grandTotal)}</span>
                </div>
              )}
            </div>
          )}

          {/* Hajatan Details */}
          {order.requestDetails && (
            <div className="space-y-2">
              <h3 className="font-extrabold text-slate-900 text-sm">Rincian Request Bahan Hajatan:</h3>
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 text-xs font-medium text-slate-800 whitespace-pre-line leading-relaxed">
                {order.requestDetails}
              </div>
            </div>
          )}

          {/* Action Button: WhatsApp CS */}
          <div className="pt-2 text-center">
            <a
              href={`https://wa.me/6281329990699?text=${encodeURIComponent(
                `Halo Admin Cahaya Sayur AR! Saya ingin menanyakan status pesanan saya dengan ID: *${order.id}*. Terima kasih.`
              )}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-2xl font-extrabold text-xs shadow-md transition-all cursor-pointer"
            >
              <PhoneCall className="w-4 h-4" />
              <span>Ada Kendala? Hubungi Admin via WhatsApp</span>
            </a>
          </div>

        </div>
      )}
    </div>
  );
}

export default function LacakPesananPage() {
  return (
    <Suspense fallback={<div className="max-w-4xl mx-auto px-4 py-20 text-center font-bold text-slate-500">Memuat Pelacakan Pesanan...</div>}>
      <TrackingContent />
    </Suspense>
  );
}

