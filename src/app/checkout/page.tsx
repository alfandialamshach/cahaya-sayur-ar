'use client';

import { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import SafeImage from '@/src/components/SafeImage';
import { useSearchParams } from 'next/navigation';
import { useCartStore } from '@/src/store/cartStore';
import { useToastStore } from '@/src/store/toastStore';
import { useHydrated } from '@/src/hooks/useHydrated';
import Button from '@/src/components/Button';
import InvoiceModal, { InvoiceData } from '@/src/components/InvoiceModal';
import GoogleAuthModal from '@/src/components/GoogleAuthModal';
import { useCustomerAuthStore } from '@/src/store/customerAuthStore';
import { useStoreSettings } from '@/src/store/settingsStore';
import { calculateShipping, SHIPPING_ZONES } from '@/src/utils/shipping';
import { 
  CheckCircle2, 
  Truck, 
  ArrowLeft, 
  CreditCard, 
  QrCode, 
  Banknote, 
  Building2, 
  Sparkles,
  PhoneCall,
  Sun,
  Clock,
  AlertTriangle,
  Printer
} from 'lucide-react';

import { useOrderStore } from '@/src/store/orderStore';
import { useUserProfileStore } from '@/src/store/userProfileStore';
import { fetchProductsFromBackend, submitCheckoutOrderToBackend, validatePromoCodeWithBackend } from '@/src/services/api';
import { formatRupiah } from '@/src/utils/format';

function CheckoutContent() {
  const searchParams = useSearchParams();
  const initialZone = searchParams.get('zone') || 'wangon-kota';
  const promoCode = searchParams.get('promo') || '';

  const isHydrated = useHydrated();
  const [loading, setLoading] = useState(false);
  const [orderSuccess, setOrderSuccess] = useState(false);
  const [orderId, setOrderId] = useState('');
  const [hasAutoFilled, setHasAutoFilled] = useState(false);

  // Riwayat pesanan di perangkat ini (hanya setelah server mengonfirmasi) & User Profile Store
  const addCheckoutOrder = useOrderStore((state) => state.addCheckoutOrder);
  const { profile, saveProfile } = useUserProfileStore();
  const { customer, isAuthenticated: isCustomerLoggedIn } = useCustomerAuthStore();
  const [isGoogleModalOpen, setIsGoogleModalOpen] = useState(false);

  // Invoice Modal State
  const [isInvoiceOpen, setIsInvoiceOpen] = useState(false);
  const [currentInvoice, setCurrentInvoice] = useState<InvoiceData | null>(null);

  // Form Fields
  const [fullName, setFullName] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [address, setAddress] = useState('');
  const [subDistrict, setSubDistrict] = useState('');
  const [city, setCity] = useState('Kabupaten Banyumas');
  const [notes, setNotes] = useState('');
  const [deliveryTime, setDeliveryTime] = useState<'subuh' | 'pagi' | 'sore'>('subuh');
  const [paymentMethod, setPaymentMethod] = useState<'qris' | 'transfer' | 'cod'>('qris');
  const [selectedZoneId, setSelectedZoneId] = useState(initialZone);

  const getDeliveryTimeLabel = (slot: 'subuh' | 'pagi' | 'sore') => {
    switch (slot) {
      case 'subuh':
        return 'Subuh Segar (05:30 - 07:00 WIB) — Masak Sarapan';
      case 'pagi':
        return 'Pagi Nyaman (08:30 - 10:30 WIB) — Belanja Harian';
      case 'sore':
        return 'Sore Hari (15:30 - 17:00 WIB) — Masak Malam';
    }
  };

  const { items, clearCart, getTotal, getItemCount, refreshFromServer } = useCartStore();

  // Samakan harga & ketersediaan keranjang dengan server (abaikan bila daftar kosong/gagal).
  useEffect(() => {
    if (!isHydrated) return;
    fetchProductsFromBackend()
      .then((products) => products.length > 0 && refreshFromServer(products))
      .catch(() => {});
  }, [isHydrated, refreshFromServer]);
  const showToast = useToastStore((state) => state.showToast);
  const { isClosed, closedNotice } = useStoreSettings();

  // Pratinjau diskon voucher dari keranjang; angka final tetap dihitung server saat pesanan dibuat.
  const [discountAmount, setDiscountAmount] = useState(0);
  useEffect(() => {
    if (!promoCode || items.length === 0) return;
    const subtotalNow = items.reduce(
      (t, i) => t + (i.selectedVariant ? i.selectedVariant.price : i.product.price) * i.quantity,
      0
    );
    validatePromoCodeWithBackend(
      promoCode,
      subtotalNow,
      items.map((i) => ({
        productId: i.product.id,
        category: i.product.category,
        price: i.selectedVariant ? i.selectedVariant.price : i.product.price,
        quantity: i.quantity,
      }))
    )
      .then((r) => setDiscountAmount(r.isValid ? r.discountAmount : 0))
      .catch(() => setDiscountAmount(0));
  }, [promoCode, items]);

  // Auto-fill from Google customer profile or saved local profile on mount
  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect */
    if (isHydrated && !hasAutoFilled) {
      if (customer) {
        setFullName((prev) => prev || customer.fullName || '');
        if (customer.phone) {
          setWhatsapp((prev) => prev || customer.phone || '');
        }
      }
      if (profile) {
        setFullName((prev) => prev || profile.fullName || '');
        setWhatsapp((prev) => prev || profile.whatsapp || '');
        setAddress((prev) => prev || profile.address || '');
        setSubDistrict((prev) => prev || profile.subDistrict || '');
        if (profile.city) setCity(profile.city);
      }
      setHasAutoFilled(true);
    }
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [isHydrated, profile, customer, hasAutoFilled]);

  if (!isHydrated) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-20 text-center text-slate-500 font-semibold">
        Memuat Halaman Checkout...
      </div>
    );
  }

  const subtotal = getTotal();
  const shippingCalc = calculateShipping(subtotal, selectedZoneId);
  const grandTotal = Math.max(0, subtotal + shippingCalc.netShippingFee - discountAmount);

  const handleOrderSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!fullName || !whatsapp || !address || !subDistrict || !city) {
      showToast('Mohon lengkapi semua bidang data penerima!', 'warning');
      return;
    }

    setLoading(true);

    let invoiceData: InvoiceData;
    try {
      // Server menghitung harga, ongkir, voucher, total, stok, dan nomor pesanan.
      invoiceData = await submitCheckoutOrderToBackend({
        fullName,
        whatsapp,
        address,
        subDistrict,
        city,
        deliveryTime: getDeliveryTimeLabel(deliveryTime),
        paymentMethod: paymentMethod.toUpperCase(),
        shippingZoneId: selectedZoneId,
        promoCode: promoCode || undefined,
        notes,
        items: items.map((item) => ({
          productId: item.product.id,
          variantId: item.selectedVariant?.id,
          quantity: item.quantity,
          note: item.note,
        })),
      });
    } catch (err) {
      setLoading(false);
      showToast(err instanceof Error ? err.message : 'Pesanan gagal dikirim. Silakan coba lagi.', 'error');
      return;
    }

    saveProfile({ fullName, whatsapp, address, subDistrict, city });

    setOrderId(invoiceData.orderId);
    setCurrentInvoice(invoiceData);
    addCheckoutOrder(invoiceData);
    setOrderSuccess(true);
    setLoading(false);
    clearCart();
    showToast('Pesanan berhasil dibuat & tersimpan!', 'success');
  };

  const constructWhatsappUrl = () => {
    const inv = currentInvoice;
    const timeLabel = inv ? inv.deliveryTime : getDeliveryTimeLabel(deliveryTime);
    const shippingDesc = inv
      ? (inv.netShippingFee === 0
        ? '100% GRATIS ONGKIR'
        : `Kelebihan Ongkir Area (${formatRupiah(inv.netShippingFee)})`)
      : (shippingCalc.isEligibleForFreeShipping
        ? (shippingCalc.excessShippingFee > 0
          ? `Subsidi Rp 10.000 (Kelebihan Ongkir Area: ${formatRupiah(shippingCalc.excessShippingFee)})`
          : '100% GRATIS ONGKIR')
        : `Ongkir Normal (${formatRupiah(shippingCalc.baseFee)})`);

    const finalOrderId = inv ? inv.orderId : orderId;
    const finalFullName = inv ? inv.fullName : fullName;
    const finalWhatsapp = inv ? inv.whatsapp : whatsapp;
    const finalAddress = inv ? inv.address : address;
    const finalSubDistrict = inv ? inv.subDistrict : subDistrict;
    const finalCity = inv ? inv.city : city;
    const finalZoneName = inv ? inv.shippingZoneName : shippingCalc.zone.name;
    const finalPaymentMethod = inv ? inv.paymentMethod : paymentMethod.toUpperCase();
    const finalGrandTotal = inv ? inv.grandTotal : grandTotal;

    const itemsText = inv && inv.items && inv.items.length > 0
      ? inv.items.map(item => `• ${item.name} (${item.quantity}x) = ${formatRupiah(item.price * item.quantity)}`).join('%0A')
      : items.map(item => {
          const p = item.selectedVariant ? item.selectedVariant.price : item.product.price;
          const n = item.selectedVariant ? `${item.product.name} (${item.selectedVariant.name})` : item.product.name;
          return `• ${n} (${item.quantity}x) = ${formatRupiah(p * item.quantity)}`;
        }).join('%0A');

    const text = `Halo Admin Cahaya Sayur AR! Saya telah membuat pesanan baru.%0A%0A` +
      `*No Pesanan:* ${finalOrderId}%0A` +
      `*Nama:* ${encodeURIComponent(finalFullName)}%0A` +
      `*No WA:* ${encodeURIComponent(finalWhatsapp)}%0A` +
      `*Alamat:* ${encodeURIComponent(finalAddress)}, Kec. ${encodeURIComponent(finalSubDistrict)}, ${encodeURIComponent(finalCity)}%0A` +
      `*Wilayah Pengiriman:* ${encodeURIComponent(finalZoneName)}%0A` +
      `*Waktu Pengiriman:* ${encodeURIComponent(timeLabel)}%0A` +
      `*Metode Pembayaran:* ${finalPaymentMethod}%0A` +
      `*Ongkos Kirim:* ${encodeURIComponent(shippingDesc)}%0A%0A` +
      (itemsText ? `*Rincian Barang:*%0A${itemsText}%0A%0A` : '') +
      `*Total Bayar:* ${formatRupiah(finalGrandTotal)}%0A%0A` +
      `Mohon diproses dan dikirimkan. Terima kasih!`;

    return `https://wa.me/6281329990699?text=${text}`;
  };

  if (items.length === 0 && !orderSuccess) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-20 text-center space-y-4">
        <h1 className="text-2xl font-bold text-slate-900">Keranjang Belanja Anda Kosong</h1>
        <p className="text-slate-500 text-sm">Tambahkan beberapa produk terlebih dahulu sebelum melakukan checkout.</p>
        <Link href="/produk">
          <Button variant="primary" size="md">Lihat Produk</Button>
        </Link>
      </div>
    );
  }

  const storeIsClosed = isHydrated ? isClosed : false;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      
      {/* Store Closed Notice */}
      {storeIsClosed && (
        <div className="bg-amber-500/10 border-2 border-amber-500/40 rounded-3xl p-6 text-amber-900 flex items-start gap-4 shadow-sm">
          <div className="w-10 h-10 rounded-2xl bg-amber-500 text-slate-950 flex items-center justify-center shrink-0 shadow-sm mt-0.5">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <div>
            <h2 className="font-extrabold text-base text-amber-950">PEMBERITAHUAN TOKO LIBUR</h2>
            <p className="text-xs text-amber-900 mt-1 leading-relaxed">
              {closedNotice || 'Toko sedang libur sementara. Pesanan yang dibuat akan dicatat dan diproses ketika toko kembali buka.'}
            </p>
          </div>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <Link
            href="/keranjang"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-emerald-700 mb-2"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Kembali ke Keranjang</span>
          </Link>
          <h1 className="text-3xl font-black text-slate-900 tracking-tight">
            Checkout Pesanan
          </h1>
          <p className="text-slate-500 text-sm mt-1">
            Lengkapi data pengiriman dan pilih metode pembayaran untuk menyelesaikan pesanan.
          </p>
        </div>
      </div>

      <form onSubmit={handleOrderSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8">
        
        {/* Left Form Column */}
        <div className="lg:col-span-7 space-y-6">

          {/* Customer Google Logged-In Badge or Login CTA */}
          {isCustomerLoggedIn && customer ? (
            <div className="bg-emerald-50 border border-emerald-200 rounded-3xl p-4 sm:p-5 flex items-center justify-between gap-3 shadow-sm">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl overflow-hidden border border-emerald-400 bg-white shrink-0 shadow-sm">
                  {customer.avatar ? (
                    <SafeImage
                      src={customer.avatar}
                      alt={customer.fullName}
                      width={44}
                      height={44}
                      className="object-cover w-full h-full"
                      unoptimized
                    />
                  ) : (
                    <div className="w-full h-full bg-emerald-700 text-white font-bold flex items-center justify-center text-sm">
                      {customer.fullName.charAt(0)}
                    </div>
                  )}
                </div>
                <div>
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-800">
                    <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                    <span>Akun Google Terverifikasi</span>
                  </div>
                  <div className="text-sm font-black text-slate-900">{customer.fullName}</div>
                  <div className="text-xs text-slate-500">{customer.email}</div>
                </div>
              </div>
              <Link href="/pesanan-saya" className="text-xs font-bold text-emerald-700 hover:underline shrink-0">
                Pesanan Saya &rarr;
              </Link>
            </div>
          ) : (
            <div className="bg-white border border-slate-200 rounded-3xl p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-sm">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-slate-50 flex items-center justify-center shadow-inner shrink-0 border border-slate-200">
                  <svg viewBox="0 0 24 24" className="w-5 h-5">
                    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                  </svg>
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-800">Punya Akun Google?</p>
                  <p className="text-[11px] text-slate-500">Masuk untuk mengisi otomatis data penerima &amp; memantau status pesanan.</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsGoogleModalOpen(true)}
                className="bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
              >
                Masuk Akun Google
              </button>
            </div>
          )}
          
          {/* Shipping Info Card */}
          <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-5">
            <h2 className="font-extrabold text-slate-900 text-lg border-b border-slate-100 pb-3 flex items-center gap-2">
              <Truck className="w-5 h-5 text-emerald-700" />
              <span>Alamat Pengiriman &amp; Penerima</span>
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700">Nama Lengkap *</label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: Budi Santoso"
                  autoComplete="name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 text-sm rounded-xl font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700">Nomor WhatsApp *</label>
                <input
                  type="tel"
                  required
                  placeholder="Contoh: 081329990699"
                  autoComplete="tel" inputMode="tel"
                  value={whatsapp}
                  onChange={(e) => setWhatsapp(e.target.value)}
                  className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 text-sm rounded-xl font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700">Wilayah / Jarak Pengiriman *</label>
              <div className="relative">
                <select
                  value={selectedZoneId}
                  onChange={(e) => setSelectedZoneId(e.target.value)}
                  className="w-full px-4 py-2.5 bg-emerald-50/60 border border-emerald-200 text-sm rounded-xl font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
                >
                  {SHIPPING_ZONES.map((zone) => (
                    <option key={zone.id} value={zone.id}>
                      {zone.name} (Tarif Ongkir Normal: {formatRupiah(zone.baseFee)})
                    </option>
                  ))}
                </select>
              </div>
              <p className="text-[11px] text-slate-500">
                {shippingCalc.zone.description}
              </p>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700">Alamat Lengkap (Jalan, No. Rumah, RT/RW) *</label>
              <textarea
                required
                rows={2}
                placeholder="Contoh: Kalipetung, RT 01/RW 02, Klapagading"
                autoComplete="street-address"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 text-sm rounded-xl font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500 resize-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700">Kecamatan *</label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: Wangon"
                  autoComplete="address-level3"
                  value={subDistrict}
                  onChange={(e) => setSubDistrict(e.target.value)}
                  className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 text-sm rounded-xl font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700">Kota / Kabupaten *</label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: Kabupaten Banyumas"
                  autoComplete="address-level2"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 text-sm rounded-xl font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700">Catatan Pesanan (Opsional)</label>
              <input
                type="text"
                placeholder="Contoh: Tolong pilihkan wortel ukuran besar, titip di sekuriti"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 text-sm rounded-xl font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>

          </div>

          {/* Delivery Schedule Card */}
          <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-4">
            <h2 className="font-extrabold text-slate-900 text-lg border-b border-slate-100 pb-3 flex items-center gap-2">
              <Clock className="w-5 h-5 text-emerald-700" />
              <span>Pilihan Slot Jam Pengantaran</span>
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              
              {/* Option 1: Subuh Segar */}
              <label
                className={`p-4 rounded-2xl border-2 transition-all cursor-pointer flex flex-col justify-between gap-3 ${
                  deliveryTime === 'subuh'
                    ? 'border-emerald-600 bg-emerald-50/60 shadow-md ring-1 ring-emerald-500'
                    : 'border-slate-200 hover:border-slate-300 bg-white'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-emerald-700 text-white flex items-center justify-center shrink-0 shadow-sm">
                    <Sun className="w-4 h-4" />
                  </div>
                  <span className="text-[11px] font-black uppercase tracking-wider text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded-md">
                    Subuh Segar
                  </span>
                </div>
                <input
                  type="radio"
                  name="deliveryTime"
                  value="subuh"
                  checked={deliveryTime === 'subuh'}
                  onChange={() => setDeliveryTime('subuh')}
                  className="sr-only"
                />
                <div>
                  <div className="font-extrabold text-slate-900 text-sm">05:30 - 07:00 WIB</div>
                  <div className="text-[11px] text-slate-500 mt-0.5">Pas untuk masak sarapan keluarga</div>
                </div>
              </label>

              {/* Option 2: Pagi Nyaman */}
              <label
                className={`p-4 rounded-2xl border-2 transition-all cursor-pointer flex flex-col justify-between gap-3 ${
                  deliveryTime === 'pagi'
                    ? 'border-emerald-600 bg-emerald-50/60 shadow-md ring-1 ring-emerald-500'
                    : 'border-slate-200 hover:border-slate-300 bg-white'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-amber-500 text-slate-950 flex items-center justify-center shrink-0 shadow-sm">
                    <Truck className="w-4 h-4" />
                  </div>
                  <span className="text-[11px] font-black uppercase tracking-wider text-amber-800 bg-amber-100 px-2 py-0.5 rounded-md">
                    Pagi Nyaman
                  </span>
                </div>
                <input
                  type="radio"
                  name="deliveryTime"
                  value="pagi"
                  checked={deliveryTime === 'pagi'}
                  onChange={() => setDeliveryTime('pagi')}
                  className="sr-only"
                />
                <div>
                  <div className="font-extrabold text-slate-900 text-sm">08:30 - 10:30 WIB</div>
                  <div className="text-[11px] text-slate-500 mt-0.5">Belanja santai harian Wangon</div>
                </div>
              </label>

              {/* Option 3: Sore Hari */}
              <label
                className={`p-4 rounded-2xl border-2 transition-all cursor-pointer flex flex-col justify-between gap-3 ${
                  deliveryTime === 'sore'
                    ? 'border-emerald-600 bg-emerald-50/60 shadow-md ring-1 ring-emerald-500'
                    : 'border-slate-200 hover:border-slate-300 bg-white'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-teal-600 text-white flex items-center justify-center shrink-0 shadow-sm">
                    <Clock className="w-4 h-4" />
                  </div>
                  <span className="text-[11px] font-black uppercase tracking-wider text-teal-800 bg-teal-100 px-2 py-0.5 rounded-md">
                    Sore Hari
                  </span>
                </div>
                <input
                  type="radio"
                  name="deliveryTime"
                  value="sore"
                  checked={deliveryTime === 'sore'}
                  onChange={() => setDeliveryTime('sore')}
                  className="sr-only"
                />
                <div>
                  <div className="font-extrabold text-slate-900 text-sm">15:30 - 17:00 WIB</div>
                  <div className="text-[11px] text-slate-500 mt-0.5">Persiapan masak makan malam</div>
                </div>
              </label>

            </div>
          </div>

          {/* Payment Method Card */}
          <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-4">
            <h2 className="font-extrabold text-slate-900 text-lg border-b border-slate-100 pb-3 flex items-center gap-2">
              <CreditCard className="w-5 h-5 text-emerald-700" />
              <span>Metode Pembayaran</span>
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              
              {/* QRIS Option */}
              <label
                className={`p-4 rounded-2xl border-2 transition-all cursor-pointer flex flex-col items-center text-center space-y-2 ${
                  paymentMethod === 'qris'
                    ? 'border-emerald-600 bg-emerald-50/60 shadow-md'
                    : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <input
                  type="radio"
                  name="payment"
                  value="qris"
                  checked={paymentMethod === 'qris'}
                  onChange={() => setPaymentMethod('qris')}
                  className="sr-only"
                />
                <QrCode className="w-7 h-7 text-emerald-700" />
                <div>
                  <div className="font-extrabold text-slate-900 text-xs">QRIS / Instant</div>
                  <div className="text-[10px] text-slate-500">GoPay, OVO, ShopeePay</div>
                </div>
              </label>

              {/* Transfer Bank Option */}
              <label
                className={`p-4 rounded-2xl border-2 transition-all cursor-pointer flex flex-col items-center text-center space-y-2 ${
                  paymentMethod === 'transfer'
                    ? 'border-emerald-600 bg-emerald-50/60 shadow-md'
                    : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <input
                  type="radio"
                  name="payment"
                  value="transfer"
                  checked={paymentMethod === 'transfer'}
                  onChange={() => setPaymentMethod('transfer')}
                  className="sr-only"
                />
                <Building2 className="w-7 h-7 text-emerald-700" />
                <div>
                  <div className="font-extrabold text-slate-900 text-xs">Transfer Bank</div>
                  <div className="text-[10px] text-slate-500">BCA, Mandiri, BRI</div>
                </div>
              </label>

              {/* COD Option */}
              <label
                className={`p-4 rounded-2xl border-2 transition-all cursor-pointer flex flex-col items-center text-center space-y-2 ${
                  paymentMethod === 'cod'
                    ? 'border-emerald-600 bg-emerald-50/60 shadow-md'
                    : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <input
                  type="radio"
                  name="payment"
                  value="cod"
                  checked={paymentMethod === 'cod'}
                  onChange={() => setPaymentMethod('cod')}
                  className="sr-only"
                />
                <Banknote className="w-7 h-7 text-emerald-700" />
                <div>
                  <div className="font-extrabold text-slate-900 text-xs">COD (Bayar Tempat)</div>
                  <div className="text-[10px] text-slate-500">Bayar saat sayur sampai</div>
                </div>
              </label>

            </div>
          </div>

        </div>

        {/* Right Summary Column */}
        <div className="lg:col-span-5">
          <div className="bg-white rounded-3xl p-4 sm:p-8 border border-slate-200 shadow-sm space-y-6 lg:sticky lg:top-24">
            
            <h2 className="font-extrabold text-slate-900 text-lg border-b border-slate-100 pb-3">
              Ringkasan Pesanan ({getItemCount()} Item)
            </h2>

            <div className="space-y-3 max-h-60 overflow-y-auto pr-1">
              {items.map((item) => {
                const price = item.selectedVariant ? item.selectedVariant.price : item.product.price;
                const itemKey = `${item.product.id}-${item.selectedVariant?.id || 'default'}`;
                return (
                  <div key={itemKey} className="flex items-center justify-between text-xs py-1.5 border-b border-slate-50">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded">
                        {item.quantity}x
                      </span>
                      <span className="font-bold text-slate-800 line-clamp-1">
                        {item.product.name}
                        {item.selectedVariant && (
                          <span className="text-amber-800 font-normal ml-1">({item.selectedVariant.name})</span>
                        )}
                      </span>
                    </div>
                    <span className="font-extrabold text-slate-900 shrink-0 ml-2">
                      {formatRupiah(price * item.quantity)}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Price & Shipping Breakdown */}
            <div className="space-y-2.5 text-sm text-slate-600 border-t border-slate-100 pt-4">
              <div className="flex justify-between">
                <span>Subtotal Produk</span>
                <span className="font-bold text-slate-900">{formatRupiah(subtotal)}</span>
              </div>

              <div className="flex justify-between items-center text-xs">
                <span>Tarif Ongkir Wilayah</span>
                <span className="font-semibold text-slate-700">{formatRupiah(shippingCalc.baseFee)}</span>
              </div>

              {shippingCalc.isEligibleForFreeShipping && (
                <div className="flex justify-between items-center text-xs text-emerald-700 font-bold">
                  <span>Subsidi Gratis Ongkir (Maks Rp 10.000)</span>
                  <span>-{formatRupiah(shippingCalc.freeShippingSubsidy)}</span>
                </div>
              )}

              <div className="flex justify-between items-center pt-1 border-t border-dashed border-slate-200">
                <span className="font-semibold text-slate-800">Ongkos Kirim Final</span>
                {shippingCalc.netShippingFee === 0 ? (
                  <span className="text-xs font-extrabold text-emerald-700 bg-emerald-100 px-2.5 py-1 rounded">
                    GRATIS ONGKIR
                  </span>
                ) : (
                  <div className="text-right">
                    <span className="font-bold text-slate-900">{formatRupiah(shippingCalc.netShippingFee)}</span>
                    {shippingCalc.excessShippingFee > 0 && (
                      <div className="text-[10px] font-bold text-amber-700">
                        (Kelebihan Ongkir Area)
                      </div>
                    )}
                  </div>
                )}
              </div>

              {shippingCalc.excessShippingFee > 0 && (
                <div className="text-[11px] text-blue-900 bg-blue-50 p-2.5 rounded-xl border border-blue-200">
                  Subsidi Rp 10.000 dipasang. Sisa kelebihan ongkir area <strong>{shippingCalc.zone.name}</strong>: <strong>{formatRupiah(shippingCalc.excessShippingFee)}</strong>.
                </div>
              )}

              <div className="border-t border-slate-200 pt-3 flex justify-between items-baseline">
                <span className="font-bold text-slate-900 text-base">Total Bayar</span>
                <span className="font-black text-emerald-700 text-2xl">
                  {formatRupiah(grandTotal)}
                </span>
              </div>
            </div>

            <Button
              type="submit"
              variant="primary"
              size="lg"
              fullWidth
              disabled={loading}
              className="font-extrabold bg-emerald-700 hover:bg-emerald-800 shadow-lg shadow-emerald-600/30 text-base"
            >
              {loading ? 'Memproses Pesanan...' : 'Buat Pesanan Sekarang'}
            </Button>

            <p className="text-[11px] text-center text-slate-500">
              Dengan mengklik tombol di atas, Anda menyetujui syarat &amp; ketentuan transaksi Cahaya Sayur AR.
            </p>

          </div>
        </div>

      </form>

      {/* Order Success Modal */}
      {orderSuccess && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-8 space-y-6 text-center shadow-2xl relative border border-emerald-100 animate-in fade-in zoom-in duration-300">
            
            <div className="w-16 h-16 bg-emerald-100 text-emerald-700 rounded-full flex items-center justify-center mx-auto shadow-md">
              <CheckCircle2 className="w-10 h-10" />
            </div>

            <div className="space-y-2">
              <div className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 bg-emerald-50 px-3 py-1 rounded-full">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Transaksi Berhasil</span>
              </div>
              <h2 className="text-2xl font-black text-slate-900">
                Pesanan Berhasil Dibuat!
              </h2>
              <p className="text-xs text-slate-500">
                Nomor Referensi Pesanan Anda:
              </p>
              <div className="bg-slate-100 text-slate-900 font-mono font-black text-lg py-2 rounded-xl tracking-wider select-all border border-slate-200">
                {orderId}
              </div>
            </div>

            <div className="bg-emerald-50/70 rounded-2xl p-4 text-left text-xs text-slate-700 space-y-2 border border-emerald-100">
              <div className="flex justify-between">
                <span>Penerima:</span>
                <strong className="text-slate-900">{currentInvoice?.fullName || fullName}</strong>
              </div>
              <div className="flex justify-between">
                <span>Alamat:</span>
                <strong className="text-slate-900">{currentInvoice?.subDistrict || subDistrict}, {currentInvoice?.city || city}</strong>
              </div>
              <div className="flex justify-between">
                <span>Wilayah Pengiriman:</span>
                <strong className="text-slate-900">{currentInvoice?.shippingZoneName || shippingCalc.zone.name}</strong>
              </div>
              <div className="flex justify-between">
                <span>Status Ongkir:</span>
                <strong className="text-emerald-800">
                  {currentInvoice
                    ? (currentInvoice.netShippingFee === 0 ? 'Gratis Ongkir' : `Kelebihan Ongkir ${formatRupiah(currentInvoice.netShippingFee)}`)
                    : (shippingCalc.netShippingFee === 0 ? 'Gratis Ongkir' : `Kelebihan Ongkir ${formatRupiah(shippingCalc.netShippingFee)}`)}
                </strong>
              </div>
              <div className="flex justify-between">
                <span>Waktu Kirim:</span>
                <strong className="text-emerald-800 font-extrabold text-right">
                  {currentInvoice?.deliveryTime || getDeliveryTimeLabel(deliveryTime)}
                </strong>
              </div>
              <div className="flex justify-between">
                <span>Metode Bayar:</span>
                <strong className="text-slate-900 uppercase">{currentInvoice?.paymentMethod || paymentMethod}</strong>
              </div>
              <div className="flex justify-between border-t border-emerald-200/60 pt-2 font-bold text-emerald-800 text-sm">
                <span>Total Tagihan:</span>
                <span>{formatRupiah(currentInvoice?.grandTotal ?? grandTotal)}</span>
              </div>
            </div>

            <div className="space-y-3 pt-2">
              {/* Print Receipt Button */}
              <button
                type="button"
                onClick={() => setIsInvoiceOpen(true)}
                className="w-full inline-flex items-center justify-center gap-2 bg-slate-900 hover:bg-slate-800 text-amber-300 font-extrabold py-3.5 px-6 rounded-xl shadow-md text-sm transition-all cursor-pointer border border-slate-800"
              >
                <Printer className="w-5 h-5 text-amber-400" />
                <span>Cetak Nota Pembelian / Download PDF</span>
              </button>

              <a
                href={constructWhatsappUrl()}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full inline-flex items-center justify-center gap-2 bg-emerald-700 hover:bg-emerald-800 text-white font-extrabold py-3.5 px-6 rounded-xl shadow-lg shadow-emerald-600/30 text-sm transition-all"
              >
                <PhoneCall className="w-5 h-5" />
                <span>Konfirmasi via WhatsApp</span>
              </a>

              <Link href="/" className="block">
                <Button variant="ghost" size="md" fullWidth>
                  Kembali ke Beranda
                </Button>
              </Link>
            </div>

          </div>
        </div>
      )}

      {/* Invoice Printable Modal */}
      <InvoiceModal
        isOpen={isInvoiceOpen}
        onClose={() => setIsInvoiceOpen(false)}
        invoice={currentInvoice}
      />

      {/* Google Sign-In Modal */}
      <GoogleAuthModal
        isOpen={isGoogleModalOpen}
        onClose={() => setIsGoogleModalOpen(false)}
      />

    </div>
  );
}

export default function CheckoutPage() {
  return (
    <Suspense fallback={
      <div className="max-w-7xl mx-auto px-4 py-20 text-center text-slate-500 font-semibold">
        Memuat Halaman Checkout...
      </div>
    }>
      <CheckoutContent />
    </Suspense>
  );
}
