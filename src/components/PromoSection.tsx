'use client';

import { usePromoStore } from '@/src/store/promoStore';
import { useToastStore } from '@/src/store/toast';
import { useHydrated } from '@/src/hooks/useHydrated';
import { Tag, Sparkles, Copy, Check, ArrowRight } from 'lucide-react';
import { useState } from 'react';
import Link from 'next/link';

export default function PromoSection() {
  const isHydrated = useHydrated();
  const promos = usePromoStore((state) => state.promos);
  const showToast = useToastStore((state) => state.showToast);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  if (!isHydrated) return null;

  const activePromos = promos.filter((p) => p.isActive);

  if (activePromos.length === 0) return null;

  const handleCopyCode = (code: string, id: string) => {
    navigator.clipboard.writeText(code);
    setCopiedId(id);
    showToast(`Kode promo "${code}" berhasil disalin!`, 'success');
    setTimeout(() => setCopiedId(null), 2500);
  };

  const formatRupiah = (amount: number) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      maximumFractionDigits: 0,
    }).format(amount);
  };

  return (
    <section className="bg-gradient-to-r from-emerald-900 via-teal-900 to-slate-900 text-white rounded-3xl p-6 sm:p-10 shadow-2xl border border-emerald-700/50 relative overflow-hidden my-12">
      <div className="absolute top-0 right-0 -mr-16 -mt-16 w-72 h-72 bg-amber-400/10 rounded-full blur-3xl pointer-events-none" />

      <div className="relative z-10 space-y-6">
        
        {/* Section Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-emerald-800/80 pb-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-400 text-slate-950 font-black text-xs shadow-md">
              <Sparkles className="w-3.5 h-3.5 fill-slate-950" />
              <span>VOUCHER PROMO &amp; DISKON HARI INI</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-black text-white tracking-tight pt-1">
              Klaim Kode Voucher hemat belanja Anda
            </h2>
            <p className="text-emerald-200 text-xs sm:text-sm">
              Salin kode promo di bawah dan tempelkan pada kolom voucher saat checkout di keranjang belanja.
            </p>
          </div>

          <Link
            href="/keranjang"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs transition-all shadow-md shrink-0"
          >
            <span>Pakai di Keranjang</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {/* Promo Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {activePromos.map((promo) => (
            <div
              key={promo.id}
              className="bg-slate-950/70 border border-emerald-700/60 hover:border-emerald-500 rounded-2xl p-5 space-y-4 shadow-xl transition-all hover:scale-[1.02] flex flex-col justify-between"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="px-3 py-1 rounded-xl bg-amber-400/20 text-amber-300 border border-amber-400/40 font-mono font-black text-base tracking-widest flex items-center gap-1.5">
                    <Tag className="w-4 h-4 text-amber-300" />
                    <span>{promo.code}</span>
                  </div>

                  <span className="px-2.5 py-1 rounded-full bg-emerald-500 text-slate-950 font-black text-[11px] shadow-sm">
                    {promo.discountType === 'percentage' ? `${promo.discountValue}% OFF` : `${formatRupiah(promo.discountValue)} OFF`}
                  </span>
                </div>

                <p className="text-xs text-slate-300 font-medium leading-relaxed pt-1">
                  {promo.description}
                </p>

                {/* Scope Info */}
                <div className="text-[11px] text-emerald-300 font-semibold pt-0.5">
                  {promo.applicableScope === 'product' ? (
                    <span>🎯 Khusus: <strong>{promo.applicableProductName || 'Produk Tertentu'}</strong></span>
                  ) : promo.applicableScope === 'category' ? (
                    <span>🏷️ Khusus Kategori: <strong className="capitalize">{promo.applicableCategory}</strong></span>
                  ) : (
                    <span>🌐 Berlaku Seluruh Produk</span>
                  )}
                  {promo.minSubtotal > 0 && ` (Min. ${formatRupiah(promo.minSubtotal)})`}
                </div>
              </div>

              <button
                onClick={() => handleCopyCode(promo.code, promo.id)}
                className={`w-full py-2.5 px-4 rounded-xl text-xs font-black transition-all flex items-center justify-center gap-2 cursor-pointer shadow-md ${
                  copiedId === promo.id
                    ? 'bg-emerald-500 text-slate-950 shadow-emerald-500/30'
                    : 'bg-emerald-800/80 hover:bg-emerald-700 text-white border border-emerald-600'
                }`}
              >
                {copiedId === promo.id ? (
                  <>
                    <Check className="w-4 h-4" />
                    <span>Berhasil Disalin!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" />
                    <span>Salin Kode &quot;{promo.code}&quot;</span>
                  </>
                )}
              </button>
            </div>
          ))}
        </div>

      </div>
    </section>
  );
}
