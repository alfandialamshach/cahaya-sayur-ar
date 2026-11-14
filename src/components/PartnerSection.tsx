'use client';

import { useState } from 'react';
import { usePartnerStore } from '@/src/store/partnerStore';
import { useHydrated } from '@/src/hooks/useHydrated';
import { Handshake, Building2, UtensilsCrossed, Sprout } from 'lucide-react';

export default function PartnerSection() {
  const isHydrated = useHydrated();
  const partners = usePartnerStore((state) => state.partners);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');

  if (!isHydrated) return null;
  if (!partners || partners.length === 0) return null;

  const categories = [
    { id: 'all', name: 'Semua Mitra' },
    { id: 'Warung & Resto', name: 'Warung & Resto' },
    { id: 'Catering & Hajatan', name: 'Catering & Hajatan' },
    { id: 'Pemasok / Supplier', name: 'Pemasok / Supplier' },
  ];

  const filteredPartners = selectedCategory === 'all'
    ? partners
    : partners.filter((p) => p.category === selectedCategory);

  const getCategoryIcon = (category: string) => {
    switch (category) {
      case 'Pemasok / Supplier':
        return <Sprout className="w-5 h-5 text-emerald-700" />;
      case 'Catering & Hajatan':
        return <Building2 className="w-5 h-5 text-amber-600" />;
      default:
        return <UtensilsCrossed className="w-5 h-5 text-teal-600" />;
    }
  };

  return (
    <div className="bg-slate-50 rounded-3xl p-8 sm:p-12 border border-slate-200/90 space-y-8 shadow-sm">
      <div className="text-center max-w-2xl mx-auto space-y-2">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold">
          <Handshake className="w-4 h-4 text-emerald-700" />
          <span>Mitra &amp; Kerjasama Kami</span>
        </div>
        <h2 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
          Telah Bekerja Sama &amp; Dipercaya Oleh
        </h2>
        <p className="text-slate-600 text-xs sm:text-sm leading-relaxed">
          Daftar usaha kuliner, catering, serta penyuplai, tengkulak pasar, &amp; petani yang bermitra dengan Cahaya Sayur AR.
        </p>
      </div>

      {/* Category Filter Pills */}
      <div className="flex items-center justify-center gap-2 flex-wrap">
        {categories.map((cat) => (
          <button
            key={cat.id}
            onClick={() => setSelectedCategory(cat.id)}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              selectedCategory === cat.id
                ? 'bg-emerald-700 text-white shadow-md'
                : 'bg-white text-slate-700 border border-slate-200 hover:border-emerald-300 hover:bg-emerald-50/50'
            }`}
          >
            {cat.name}
          </button>
        ))}
      </div>

      {/* Partner Badges / Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {filteredPartners.map((partner) => (
          <div
            key={partner.id}
            className="bg-white rounded-2xl p-5 border border-slate-200/80 shadow-sm flex items-start gap-4 hover:shadow-md hover:border-emerald-300 transition-all"
          >
            <div className="w-11 h-11 rounded-xl bg-slate-100 flex items-center justify-center shrink-0 mt-0.5 border border-slate-200">
              {partner.logoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={partner.logoUrl}
                  alt={partner.name}
                  className="w-full h-full object-cover rounded-xl"
                />
              ) : (
                getCategoryIcon(partner.category)
              )}
            </div>

            <div className="space-y-1 min-w-0">
              <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded inline-block truncate max-w-full">
                {partner.category}
              </span>
              <h3 className="font-extrabold text-slate-900 text-sm truncate">
                {partner.name}
              </h3>
              {partner.description && (
                <p className="text-[11px] text-slate-500 line-clamp-2 leading-relaxed">
                  {partner.description}
                </p>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
