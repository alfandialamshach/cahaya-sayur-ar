'use client';

import { useState, useEffect } from 'react';
import { fetchProductsFromBackend } from '@/src/services/api';
import Link from 'next/link';
import { useCartStore } from '@/src/store/cartStore';
import { useToastStore } from '@/src/store/toastStore';
import { useHydrated } from '@/src/hooks/useHydrated';
import CartItem from '@/src/components/CartItem';
import EmptyState from '@/src/components/EmptyState';
import Button from '@/src/components/Button';
import { calculateShipping, SHIPPING_ZONES, MAX_FREE_SHIPPING_SUBSIDY } from '@/src/utils/shipping';
import {
  ShoppingBag,
  ArrowRight,
  Trash2,
  ShieldCheck,
  Truck,
  ArrowLeft,
  Sparkles,
  MapPin,
  PartyPopper,
  Info,
} from 'lucide-react';

import { usePromoStore } from '@/src/store/promoStore';
import { askConfirm } from '@/src/store/confirmStore';
import { formatRupiah } from '@/src/utils/format';

export default function CartPage() {
  const isHydrated = useHydrated();
  const [promoCode, setPromoCode] = useState('');
  const [discountAmount, setDiscountAmount] = useState(0);
  const [promoApplied, setPromoApplied] = useState(false);
  const [appliedPromoName, setAppliedPromoName] = useState('');
  const [selectedZoneId, setSelectedZoneId] = useState('wangon-kota');

  const { items, clearCart, getTotal, getItemCount, refreshFromServer } = useCartStore();

  // Samakan harga & ketersediaan keranjang dengan server (abaikan bila daftar kosong/gagal).
  useEffect(() => {
    if (!isHydrated) return;
    fetchProductsFromBackend()
      .then((products) => products.length > 0 && refreshFromServer(products))
      .catch(() => {});
  }, [isHydrated, refreshFromServer]);
  const showToast = useToastStore((state) => state.showToast);
  const validatePromoCode = usePromoStore((state) => state.validatePromoCode);
  const promos = usePromoStore((state) => state.promos);
  const activePromos = promos.filter((p) => p.isActive);

  if (!isHydrated) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-20 text-center text-slate-500 font-semibold">
        Memuat Keranjang Belanja...
      </div>
    );
  }

  const subtotal = getTotal();
  const shippingCalc = calculateShipping(subtotal, selectedZoneId);
  const grandTotal = Math.max(0, subtotal + shippingCalc.netShippingFee - discountAmount);

  const handleApplyPromo = (e: React.FormEvent) => {
    e.preventDefault();
    const result = validatePromoCode(promoCode, subtotal, items);
    if (result.isValid) {
      setDiscountAmount(result.discountAmount);
      setPromoApplied(true);
      setAppliedPromoName(result.promo?.code || promoCode.trim().toUpperCase());
      showToast(result.message, 'success');
    } else {
      setDiscountAmount(0);
      setPromoApplied(false);
      setAppliedPromoName('');
      showToast(result.message, 'warning');
    }
  };

  const handleClearCart = async () => {
    if (!(await askConfirm('Kosongkan semua isi keranjang?', { confirmLabel: 'Ya, kosongkan' }))) return;
    clearCart();
    showToast('Keranjang belanja telah dikosongkan.', 'info');
  };

  if (items.length === 0) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <EmptyState
          headingLevel={1}
          title="Keranjang Belanja Masih Kosong"
          description="Anda belum menambahkan produk sayuran segar atau kebutuhan harian ke dalam keranjang. Yuk jelajahi pilihan produk segar kami!"
          actionLabel="Mulai Belanja Sekarang"
          actionHref="/produk"
          icon={<ShoppingBag className="w-12 h-12 text-emerald-700" />}
        />
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 pb-28 lg:pb-10 space-y-6 sm:space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <h1 className="text-3xl font-black text-slate-900 tracking-tight flex items-center gap-3">
            <span>Keranjang Belanja</span>
            <span className="text-sm font-bold text-emerald-700 bg-emerald-100 px-3 py-1 rounded-full">
              {getItemCount()} Item
            </span>
          </h1>
          <p className="text-slate-500 text-sm mt-1">
            Periksa ulang barang belanjaan Anda sebelum melanjutkan ke proses transaksi checkout.
          </p>
        </div>

        <button
          onClick={handleClearCart}
          className="inline-flex items-center gap-2 text-xs font-bold text-slate-600 hover:text-rose-700 hover:bg-rose-50 px-3 py-2 rounded-xl transition-colors self-start sm:self-auto cursor-pointer"
        >
          <Trash2 className="w-4 h-4" />
          <span>Kosongkan Keranjang</span>
        </button>
      </div>

      {/* Special Banner: Hajatan & Borongan Request */}
      <div className="bg-gradient-to-r from-amber-500 via-amber-600 to-emerald-700 text-slate-950 p-4 sm:p-5 rounded-2xl shadow-md flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-slate-950 text-amber-400 flex items-center justify-center shrink-0 shadow-inner">
            <PartyPopper className="w-5 h-5" />
          </div>
          <div>
            <div className="font-extrabold text-sm text-slate-950">
              Butuh Sayuran Segar Jumlah Besar / Porsi Hajatan?
            </div>
            <div className="text-xs text-slate-900 font-medium">
              Bisa pesan borongan &amp; request jenis sayur/bumbu khusus dengan harga terjangkau!
            </div>
          </div>
        </div>
        <Link
          href="/pesanan-hajatan"
          className="bg-slate-950 hover:bg-slate-900 text-amber-300 font-extrabold text-xs px-4 py-2.5 rounded-xl shadow-md transition-all shrink-0 flex items-center gap-1.5"
        >
          <span>Request Hajatan</span>
          <ArrowRight className="w-4 h-4 text-amber-400" />
        </Link>
      </div>

      {/* Main Grid: Items List & Order Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8">
        {/* Left: Cart Item List */}
        <div className="lg:col-span-8 space-y-4">
          <div className="space-y-3">
            {items.map((item) => (
              <CartItem key={item.product.id} item={item} />
            ))}
          </div>

          <div className="pt-4 flex items-center justify-between">
            <Link
              href="/produk"
              className="inline-flex items-center gap-2 text-xs font-bold text-slate-600 hover:text-emerald-700 bg-white border border-slate-200 px-4 py-2.5 rounded-xl shadow-sm transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Tambah Produk Lain</span>
            </Link>
          </div>
        </div>

        {/* Right: Summary Card */}
        <div className="lg:col-span-4">
          <div className="bg-white rounded-3xl p-4 sm:p-6 border border-slate-200 shadow-sm space-y-6 lg:sticky lg:top-24">
            <h2 className="font-extrabold text-slate-900 text-lg border-b border-slate-100 pb-3">Ringkasan Belanja</h2>

            {/* Shipping Zone Selector */}
            <div className="space-y-2 bg-slate-50 p-3.5 rounded-2xl border border-slate-200">
              <label className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-emerald-700" />
                <span>Pilih Wilayah / Jarak Pengiriman:</span>
              </label>
              <select
                value={selectedZoneId}
                onChange={(e) => setSelectedZoneId(e.target.value)}
                className="w-full bg-white border border-slate-300 text-slate-900 font-semibold text-xs rounded-xl p-2.5 focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
              >
                {SHIPPING_ZONES.map((zone) => (
                  <option key={zone.id} value={zone.id}>
                    {zone.name} (Ongkir Normal: {formatRupiah(zone.baseFee)})
                  </option>
                ))}
              </select>
              <div className="text-[10px] text-slate-500 leading-tight">{shippingCalc.zone.description}</div>
            </div>

            {/* Active Promo Badges (1-Click Apply) */}
            {activePromos.length > 0 && (
              <div className="space-y-1.5 bg-amber-50/70 p-3 rounded-2xl border border-amber-200">
                <div className="text-[11px] font-bold text-amber-900 flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5 text-amber-600 fill-amber-500" />
                  <span>Voucher Aktif Hari Ini (Klik untuk Pasang):</span>
                </div>
                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  {activePromos.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        setPromoCode(p.code);
                        const result = validatePromoCode(p.code, subtotal, items);
                        if (result.isValid) {
                          setDiscountAmount(result.discountAmount);
                          setPromoApplied(true);
                          setAppliedPromoName(p.code);
                          showToast(result.message, 'success');
                        } else {
                          showToast(result.message, 'warning');
                        }
                      }}
                      className="text-[10px] font-mono font-bold bg-white hover:bg-emerald-50 text-slate-800 hover:text-emerald-800 border border-slate-300 hover:border-emerald-400 px-2.5 py-1 rounded-lg transition-all flex items-center gap-1 cursor-pointer shadow-sm"
                      title={p.description}
                    >
                      <span>{p.code}</span>
                      <span className="text-[9px] text-emerald-700 font-extrabold">
                        ({p.discountType === 'percentage' ? `${p.discountValue}%` : `-${formatRupiah(p.discountValue)}`}
                        )
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Promo Code Form */}
            <form onSubmit={handleApplyPromo} className="space-y-2">
              <label className="text-xs font-bold text-slate-700 block">Kode Promo Diskon:</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Contoh: SEGAR10"
                  value={promoCode}
                  onChange={(e) => setPromoCode(e.target.value)}
                  className="flex-1 px-3.5 py-2 bg-slate-50 border border-slate-200 text-xs font-semibold rounded-xl text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500 uppercase"
                />
                <button
                  type="submit"
                  className="px-3.5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold rounded-xl transition-colors cursor-pointer"
                >
                  Pakai
                </button>
              </div>
              {promoApplied && (
                <div className="text-[11px] font-bold text-emerald-700 flex items-center justify-between bg-emerald-50 px-3 py-1.5 rounded-xl border border-emerald-200">
                  <div className="flex items-center gap-1">
                    <Sparkles className="w-3.5 h-3.5 text-emerald-700" />
                    <span>Kupon {appliedPromoName} Aktif</span>
                  </div>
                  <span>-{formatRupiah(discountAmount)}</span>
                </div>
              )}
            </form>

            {/* Subtotal & Totals Breakdown */}
            <div className="space-y-3 text-sm text-slate-600 border-t border-slate-100 pt-4">
              <div className="flex justify-between">
                <span>Subtotal ({getItemCount()} Item)</span>
                <span className="font-bold text-slate-900">{formatRupiah(subtotal)}</span>
              </div>

              {discountAmount > 0 && (
                <div className="flex justify-between text-emerald-700 font-bold">
                  <span>Diskon Promo</span>
                  <span>-{formatRupiah(discountAmount)}</span>
                </div>
              )}

              {/* Base Shipping Fee */}
              <div className="flex justify-between items-center text-xs">
                <span>Tarif Ongkir Wilayah</span>
                <span className="font-semibold text-slate-700">{formatRupiah(shippingCalc.baseFee)}</span>
              </div>

              {/* Free Shipping Subsidy Discount */}
              {shippingCalc.isEligibleForFreeShipping && (
                <div className="flex justify-between items-center text-xs text-emerald-700 font-bold">
                  <span>Subsidi Gratis Ongkir (Maks Rp 10.000)</span>
                  <span>-{formatRupiah(shippingCalc.freeShippingSubsidy)}</span>
                </div>
              )}

              {/* Net Shipping Fee */}
              <div className="flex justify-between items-center pt-1 border-t border-dashed border-slate-200">
                <span className="font-semibold text-slate-800">Ongkos Kirim Final</span>
                {shippingCalc.netShippingFee === 0 ? (
                  <span className="text-xs font-extrabold text-emerald-700 bg-emerald-100 px-2.5 py-1 rounded-md">
                    100% GRATIS ONGKIR
                  </span>
                ) : (
                  <div className="text-right">
                    <span className="font-bold text-slate-900">{formatRupiah(shippingCalc.netShippingFee)}</span>
                    {shippingCalc.isEligibleForFreeShipping && (
                      <div className="text-[10px] font-bold text-amber-700">
                        (Kelebihan Jarak {shippingCalc.zone.distanceKm})
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Free Shipping Alert Box */}
              {!shippingCalc.isEligibleForFreeShipping ? (
                <div className="text-[11px] text-amber-800 bg-amber-50 p-3 rounded-2xl border border-amber-200 space-y-1">
                  <div className="font-bold flex items-center gap-1">
                    <Info className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                    <span>Belum Memenuhi Syarat Gratis Ongkir</span>
                  </div>
                  <div>
                    Tambah belanja <strong>{formatRupiah(shippingCalc.amountNeededForFreeShipping)}</strong> lagi untuk
                    mengklaim <strong>Subsidi Gratis Ongkir s/d {formatRupiah(MAX_FREE_SHIPPING_SUBSIDY)}</strong>!
                  </div>
                </div>
              ) : shippingCalc.excessShippingFee > 0 ? (
                <div className="text-[11px] text-blue-900 bg-blue-50 p-3 rounded-2xl border border-blue-200 space-y-1">
                  <div className="font-bold flex items-center gap-1 text-blue-800">
                    <Info className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                    <span>Potongan Subsidi Ongkir Dipasang</span>
                  </div>
                  <div>
                    Selamat! Anda mendapat <strong>Subsidi Gratis Ongkir Rp 10.000</strong>. Karena pengiriman ke area{' '}
                    <strong>{shippingCalc.zone.name}</strong> melebihi batas 5 km, sisa kelebihan ongkir adalah{' '}
                    <strong>{formatRupiah(shippingCalc.excessShippingFee)}</strong>.
                  </div>
                </div>
              ) : (
                <div className="text-[11px] text-emerald-900 bg-emerald-50 p-3 rounded-2xl border border-emerald-200 font-medium">
                  Pesanan Anda memenuhi syarat <strong>100% GRATIS ONGKIR</strong>!
                </div>
              )}

              <div className="border-t border-slate-200 pt-3 flex justify-between items-baseline">
                <span className="font-bold text-slate-900 text-base">Total Bayar</span>
                <span className="font-black text-emerald-700 text-2xl">{formatRupiah(grandTotal)}</span>
              </div>
            </div>

            {/* Checkout Button */}
            <Link
              href={`/checkout?zone=${selectedZoneId}${promoApplied ? `&promo=${encodeURIComponent(appliedPromoName)}` : ''}`}
              className="block"
            >
              <Button
                variant="primary"
                size="lg"
                fullWidth
                className="font-extrabold bg-emerald-700 hover:bg-emerald-800 shadow-lg shadow-emerald-600/30"
              >
                <span>Lanjut ke Checkout</span>
                <ArrowRight className="w-5 h-5" />
              </Button>
            </Link>

            {/* Trust Info */}
            <div className="space-y-2 text-xs text-slate-500 pt-2 border-t border-slate-100">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
                <span>Transaksi Aman &amp; Data Terlindungi</span>
              </div>
              <div className="flex items-center gap-2">
                <Truck className="w-4 h-4 text-emerald-700 shrink-0" />
                <span>Garansi Pengiriman Segar Sampai Rumah</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Bar checkout menempel di bawah (HP/tablet) agar tombol selalu terjangkau */}
      <div className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-md border-t border-slate-200 shadow-[0_-4px_16px_rgba(0,0,0,0.06)] px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[11px] text-slate-500 font-medium">Total Bayar ({getItemCount()} item)</div>
            <div className="font-black text-emerald-700 text-lg leading-tight truncate">{formatRupiah(grandTotal)}</div>
          </div>
          <Link
            href={`/checkout?zone=${selectedZoneId}${promoApplied ? `&promo=${encodeURIComponent(appliedPromoName)}` : ''}`}
            className="shrink-0 inline-flex items-center gap-2 bg-emerald-700 hover:bg-emerald-800 text-white font-extrabold text-sm px-5 py-3 rounded-xl shadow-lg shadow-emerald-600/30 transition-colors"
          >
            <span>Checkout</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    </div>
  );
}
