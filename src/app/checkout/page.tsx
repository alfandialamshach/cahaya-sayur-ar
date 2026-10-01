'use client';

import { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useCartStore } from '@/src/store/cart';
import { useToastStore } from '@/src/store/toast';
import { useHydrated } from '@/src/hooks/useHydrated';
import Button from '@/src/components/Button';
import InvoiceModal, { InvoiceData } from '@/src/components/InvoiceModal';
import { useStoreSettings } from '@/src/store/storeSettings';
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

function CheckoutContent() {
  const searchParams = useSearchParams();
  const initialZone = searchParams.get('zone') || 'wangon-kota';

  const isHydrated = useHydrated();
  const [loading, setLoading] = useState(false);
  const [orderSuccess, setOrderSuccess] = useState(false);
  const [orderId, setOrderId] = useState('');
  const [hasAutoFilled, setHasAutoFilled] = useState(false);

  // Order Store & User Profile Store
  const addCheckoutOrder = useOrderStore((state) => state.addCheckoutOrder);
  const { profile, saveProfile } = useUserProfileStore();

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
  const [deliveryTime, setDeliveryTime] = useState<'hari-ini' | 'besok-pagi'>('hari-ini');
  const [paymentMethod, setPaymentMethod] = useState<'qris' | 'transfer' | 'cod'>('qris');
  const [selectedZoneId, setSelectedZoneId] = useState(initialZone);

  const { items, clearCart, getTotal, getItemCount } = useCartStore();
  const showToast = useToastStore((state) => state.showToast);
  const { isClosed, closedNotice } = useStoreSettings();

  // Auto-fill from saved profile on mount
  useEffect(() => {
    if (isHydrated && profile && !hasAutoFilled) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setFullName((prev) => prev || profile.fullName || '');
      setWhatsapp((prev) => prev || profile.whatsapp || '');
      setAddress((prev) => prev || profile.address || '');
      setSubDistrict((prev) => prev || profile.subDistrict || '');
      if (profile.city) setCity(profile.city);
      setHasAutoFilled(true);
    }
  }, [isHydrated, profile, hasAutoFilled]);

  if (!isHydrated) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-20 text-center text-slate-500 font-semibold">
        Memuat Halaman Checkout...
      </div>
    );
  }

  const subtotal = getTotal();
  const shippingCalc = calculateShipping(subtotal, selectedZoneId);
  const grandTotal = subtotal + shippingCalc.netShippingFee;

  const formatRupiah = (amount: number) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      maximumFractionDigits: 0,
    }).format(amount);
  };

  const handleOrderSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!fullName || !whatsapp || !address || !subDistrict || !city) {
      showToast('Mohon lengkapi semua bidang data penerima!', 'warning');
      return;
    }

    setLoading(true);

    setTimeout(() => {
      const generatedId = `CS-AR-${Math.floor(100000 + Math.random() * 900000)}`;
      
      const invoiceData: InvoiceData = {
        orderId: generatedId,
        date: new Date().toLocaleDateString('id-ID', {
          day: 'numeric',
          month: 'long',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        }),
        fullName,
        whatsapp,
        address,
        subDistrict,
        city,
        deliveryTime: deliveryTime === 'hari-ini' ? 'Langsung Hari Ini (Same Day)' : 'Kirim Besok Pagi (06:00-09:00 WIB)',
        paymentMethod: paymentMethod.toUpperCase(),
        items: items.map((item) => {
          const price = item.selectedVariant ? item.selectedVariant.price : item.product.price;
          const name = item.selectedVariant
            ? `${item.product.name} (${item.selectedVariant.name})`
            : item.product.name;
          const unit = item.selectedVariant ? item.selectedVariant.name : item.product.unit;
          return {
            name,
            unit,
            price,
            quantity: item.quantity,
          };
        }),
        subtotal,
        shippingZoneName: shippingCalc.zone.name,
        baseShippingFee: shippingCalc.baseFee,
        freeShippingSubsidy: shippingCalc.freeShippingSubsidy,
        netShippingFee: shippingCalc.netShippingFee,
        grandTotal,
        notes,
      };

      // Save user profile for future auto-fill
      saveProfile({ fullName, whatsapp, address, subDistrict, city });

      setOrderId(generatedId);
      setCurrentInvoice(invoiceData);
      addCheckoutOrder(invoiceData);
      setOrderSuccess(true);
      setLoading(false);
      clearCart();
      showToast('Pesanan berhasil dibuat!', 'success');
    }, 1200);
  };

  const constructWhatsappUrl = () => {
    const inv = currentInvoice;
    const timeLabel = inv ? inv.deliveryTime : (deliveryTime === 'hari-ini' ? 'Langsung Kirim Hari Ini (Same Day)' : 'Kirim Besok Pagi (Jam 06:00-09:00 WIB)');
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
        <h2 className="text-2xl font-bold text-slate-900">Keranjang Belanja Anda Kosong</h2>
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

      <form onSubmit={handleOrderSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        
        {/* Left Form Column */}
        <div className="lg:col-span-7 space-y-6">
          
          {/* Shipping Info Card */}
          <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-5">
            <h2 className="font-extrabold text-slate-900 text-lg border-b border-slate-100 pb-3 flex items-center gap-2">
              <Truck className="w-5 h-5 text-emerald-600" />
              <span>Alamat Pengiriman &amp; Penerima</span>
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700">Nama Lengkap *</label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: Budi Santoso"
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
              <Clock className="w-5 h-5 text-emerald-600" />
              <span>Pilihan Waktu Pengiriman</span>
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              
              {/* Option 1: Kirim Hari Ini */}
              <label
                className={`p-4 rounded-2xl border-2 transition-all cursor-pointer flex items-start gap-3.5 ${
                  deliveryTime === 'hari-ini'
                    ? 'border-emerald-600 bg-emerald-50/60 shadow-md'
                    : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <input
                  type="radio"
                  name="deliveryTime"
                  value="hari-ini"
                  checked={deliveryTime === 'hari-ini'}
                  onChange={() => setDeliveryTime('hari-ini')}
                  className="sr-only"
                />
                <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 mt-0.5 shadow-sm">
                  <Truck className="w-5 h-5" />
                </div>
                <div>
                  <div className="font-extrabold text-slate-900 text-sm">Langsung Kirim Hari Ini</div>
                  <div className="text-xs text-slate-500 mt-0.5">Dikirim hari ini (area Wangon &amp; sekitarnya)</div>
                </div>
              </label>

              {/* Option 2: Kirim Besok Pagi */}
              <label
                className={`p-4 rounded-2xl border-2 transition-all cursor-pointer flex items-start gap-3.5 ${
                  deliveryTime === 'besok-pagi'
                    ? 'border-emerald-600 bg-emerald-50/60 shadow-md'
                    : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                <input
                  type="radio"
                  name="deliveryTime"
                  value="besok-pagi"
                  checked={deliveryTime === 'besok-pagi'}
                  onChange={() => setDeliveryTime('besok-pagi')}
                  className="sr-only"
                />
                <div className="w-10 h-10 rounded-xl bg-amber-500 text-slate-950 flex items-center justify-center shrink-0 mt-0.5 shadow-sm">
                  <Sun className="w-5 h-5" />
                </div>
                <div>
                  <div className="font-extrabold text-slate-900 text-sm">Kirim Besok Pagi</div>
                  <div className="text-xs text-slate-500 mt-0.5">Dipilah fresh &amp; diantar jam 06:00 - 09:00 WIB</div>
                </div>
              </label>

            </div>
          </div>

          {/* Payment Method Card */}
          <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-4">
            <h2 className="font-extrabold text-slate-900 text-lg border-b border-slate-100 pb-3 flex items-center gap-2">
              <CreditCard className="w-5 h-5 text-emerald-600" />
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
          <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-6 sticky top-24">
            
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
              className="font-extrabold bg-emerald-600 hover:bg-emerald-700 shadow-lg shadow-emerald-600/30 text-base"
            >
              {loading ? 'Memproses Pesanan...' : 'Buat Pesanan Sekarang'}
            </Button>

            <p className="text-[11px] text-center text-slate-400">
              Dengan mengklik tombol di atas, Anda menyetujui syarat &amp; ketentuan transaksi Cahaya Sayur AR.
            </p>

          </div>
        </div>

      </form>

      {/* Order Success Modal */}
      {orderSuccess && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-8 space-y-6 text-center shadow-2xl relative border border-emerald-100 animate-in fade-in zoom-in duration-300">
            
            <div className="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto shadow-md">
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
                <strong className="text-emerald-800 font-extrabold">
                  {currentInvoice?.deliveryTime || (deliveryTime === 'hari-ini' ? '🚀 Langsung Hari Ini' : '🌅 Besok Pagi (Panen Baru)')}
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
                className="w-full inline-flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold py-3.5 px-6 rounded-xl shadow-lg shadow-emerald-600/30 text-sm transition-all"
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
