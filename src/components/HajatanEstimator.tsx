'use client';

import React, { useState, useMemo } from 'react';
import { Calculator, Sparkles, Check, ArrowDownToLine, Users, Utensils } from 'lucide-react';

interface MenuOption {
  id: string;
  name: string;
  description: string;
  category: 'kuah' | 'tumis' | 'lauk' | 'pelengkap';
  // Ingredients per 100 portions
  ingredientsPer100: Array<{
    name: string;
    kg: number;
    pricePerKg: number;
  }>;
}

const MENU_OPTIONS: MenuOption[] = [
  {
    id: 'sop_manten',
    name: 'Sop Manten / Sayur Bening Segar',
    description: 'Wortel, kembang kol, buncis, daun bawang & seledri',
    category: 'kuah',
    ingredientsPer100: [
      { name: 'Wortel Segar', kg: 4, pricePerKg: 12000 },
      { name: 'Kembang Kol & Kol', kg: 3, pricePerKg: 15000 },
      { name: 'Buncis Muda', kg: 2.5, pricePerKg: 14000 },
      { name: 'Daun Bawang & Seledri', kg: 1.2, pricePerKg: 22000 },
    ],
  },
  {
    id: 'sambal_goreng_kentang',
    name: 'Sambal Goreng Kentang & Ati',
    description: 'Kentang Dieng super, cabai merah keriting, santan & rempah',
    category: 'lauk',
    ingredientsPer100: [
      { name: 'Kentang Dieng Super', kg: 8, pricePerKg: 18000 },
      { name: 'Cabai Merah Keriting', kg: 2.5, pricePerKg: 42000 },
      { name: 'Tomat Segar', kg: 2, pricePerKg: 10000 },
    ],
  },
  {
    id: 'capcay_hajatan',
    name: 'Capcay Sayuran Komplit',
    description: 'Wortel, sawi putih, kembang kol, jagung manis pipil',
    category: 'tumis',
    ingredientsPer100: [
      { name: 'Wortel Segar', kg: 3.5, pricePerKg: 12000 },
      { name: 'Sawi Putih & Hijau', kg: 4, pricePerKg: 9000 },
      { name: 'Kembang Kol', kg: 2.5, pricePerKg: 18000 },
      { name: 'Jagung Manis', kg: 2, pricePerKg: 10000 },
    ],
  },
  {
    id: 'bumbu_dasar_lengkap',
    name: 'Bumbu Dasar Masakan & Dapur (Wajib)',
    description: 'Bawang merah Brebes, bawang putih kating, cabai rawit, jahe, lengkuas',
    category: 'pelengkap',
    ingredientsPer100: [
      { name: 'Bawang Merah Brebes', kg: 3.5, pricePerKg: 36000 },
      { name: 'Bawang Putih Kating', kg: 2.5, pricePerKg: 38000 },
      { name: 'Cabai Rawit Merah/Setan', kg: 1.5, pricePerKg: 45000 },
      { name: 'Jahe, Lengkuas, Kunyit & Serai', kg: 2, pricePerKg: 16000 },
    ],
  },
  {
    id: 'acar_lalapan',
    name: 'Acar Segar & Lalapan Meja',
    description: 'Timun renyah, wortel serut, cabai rawit hijau, selada keriting',
    category: 'pelengkap',
    ingredientsPer100: [
      { name: 'Timun Segar Renyah', kg: 4, pricePerKg: 8000 },
      { name: 'Wortel Serut', kg: 2, pricePerKg: 12000 },
      { name: 'Cabai Rawit Hijau & Cuka', kg: 1, pricePerKg: 32000 },
    ],
  },
];

interface HajatanEstimatorProps {
  onApply: (estimatedBudget: string, detailedList: string) => void;
}

export default function HajatanEstimator({ onApply }: HajatanEstimatorProps) {
  const [guestCount, setGuestCount] = useState<number>(300);
  const [selectedMenuIds, setSelectedMenuIds] = useState<string[]>([
    'sop_manten',
    'sambal_goreng_kentang',
    'bumbu_dasar_lengkap',
  ]);

  const portionPresets = [100, 200, 300, 500, 750, 1000];

  const toggleMenu = (id: string) => {
    setSelectedMenuIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const calculation = useMemo(() => {
    const factor = guestCount / 100;
    const ingredientMap: Record<string, { kg: number; cost: number; pricePerKg: number }> = {};

    selectedMenuIds.forEach((menuId) => {
      const menu = MENU_OPTIONS.find((m) => m.id === menuId);
      if (!menu) return;

      menu.ingredientsPer100.forEach((item) => {
        const kgNeeded = Math.round(item.kg * factor * 10) / 10;
        const itemCost = Math.round(kgNeeded * item.pricePerKg);

        if (!ingredientMap[item.name]) {
          ingredientMap[item.name] = {
            kg: kgNeeded,
            cost: itemCost,
            pricePerKg: item.pricePerKg,
          };
        } else {
          ingredientMap[item.name].kg = Math.round((ingredientMap[item.name].kg + kgNeeded) * 10) / 10;
          ingredientMap[item.name].cost += itemCost;
        }
      });
    });

    const items = Object.entries(ingredientMap).map(([name, data]) => ({
      name,
      kg: data.kg,
      cost: data.cost,
      pricePerKg: data.pricePerKg,
    }));

    const totalCost = items.reduce((sum, item) => sum + item.cost, 0);

    return { items, totalCost };
  }, [guestCount, selectedMenuIds]);

  const formatRupiah = (val: number) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      maximumFractionDigits: 0,
    }).format(val);
  };

  const handleApplyToForm = () => {
    const budgetStr = formatRupiah(calculation.totalCost);
    
    const lines = [
      `[ESTIMASI SIMULASI ${guestCount} PORSI TAMU]`,
      `Menu Dipilih: ${selectedMenuIds
        .map((id) => MENU_OPTIONS.find((m) => m.id === id)?.name)
        .filter(Boolean)
        .join(', ')}`,
      '',
      'Rincian Estimasi Sayur & Bumbu:',
      ...calculation.items.map(
        (it) => `• ${it.name}: ${it.kg} kg (~${formatRupiah(it.cost)})`
      ),
      '',
      `Perkiraan Total Budget Bahan: ${budgetStr}`,
      '(Catatan: Angka di atas merupakan estimasi standar hajatan, tim Cahaya Sayur AR siap menyesuaikan dengan selera koki Anda).'
    ];

    onApply(budgetStr, lines.join('\n'));
  };

  return (
    <div className="bg-gradient-to-br from-emerald-950 via-slate-900 to-teal-950 rounded-3xl p-6 sm:p-8 text-white border border-emerald-800/80 shadow-2xl space-y-6">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-emerald-800/60 pb-5">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-amber-400 bg-amber-950/70 px-3 py-1 rounded-full border border-amber-600/40">
            <Calculator className="w-3.5 h-3.5" />
            <span>Kalkulator Cerdas Sayur Hajatan</span>
          </div>
          <h3 className="text-xl sm:text-2xl font-black text-white">
            Hitung Kebutuhan Bahan Sayur &amp; Bumbu Otomatis
          </h3>
          <p className="text-xs text-emerald-200/80">
            Tentukan porsi tamu &amp; menu hajatan Wangon. Kami hitungkan kiloan dan perkiraan biayanya.
          </p>
        </div>

        {/* Portion Selector */}
        <div className="bg-emerald-900/60 p-4 rounded-2xl border border-emerald-700/60 space-y-2 shrink-0">
          <div className="flex items-center justify-between gap-4">
            <span className="text-xs font-bold text-emerald-200 flex items-center gap-1.5">
              <Users className="w-4 h-4 text-amber-300" />
              <span>Jumlah Tamu:</span>
            </span>
            <span className="text-lg font-black text-amber-300">{guestCount} Porsi</span>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            {portionPresets.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setGuestCount(p)}
                className={`text-[11px] font-extrabold px-2.5 py-1 rounded-lg transition-all ${
                  guestCount === p
                    ? 'bg-amber-400 text-slate-950 shadow-md font-black'
                    : 'bg-emerald-950/80 text-emerald-200 hover:bg-emerald-800/80 border border-emerald-700/50'
                }`}
              >
                {p}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Menu Choices Grid */}
      <div className="space-y-3">
        <label className="text-xs font-bold text-emerald-200 flex items-center gap-1.5 uppercase tracking-wide">
          <Utensils className="w-3.5 h-3.5 text-amber-400" />
          <span>Pilih Menu Masakan Hajatan Anda:</span>
        </label>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {MENU_OPTIONS.map((menu) => {
            const isSelected = selectedMenuIds.includes(menu.id);
            return (
              <button
                key={menu.id}
                type="button"
                onClick={() => toggleMenu(menu.id)}
                className={`text-left p-3.5 rounded-2xl border transition-all flex items-start gap-3 cursor-pointer ${
                  isSelected
                    ? 'bg-emerald-800/60 border-amber-400/80 shadow-md shadow-emerald-950'
                    : 'bg-slate-900/60 border-slate-700/80 hover:bg-slate-800/80 opacity-75 hover:opacity-100'
                }`}
              >
                <div
                  className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 mt-0.5 border ${
                    isSelected
                      ? 'bg-amber-400 border-amber-400 text-slate-950'
                      : 'border-slate-500 bg-slate-800'
                  }`}
                >
                  {isSelected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                </div>

                <div className="space-y-0.5">
                  <div className="text-xs font-bold text-white">{menu.name}</div>
                  <div className="text-[11px] text-emerald-200/70 leading-relaxed">
                    {menu.description}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Real-time Calculation Result Banner */}
      <div className="bg-slate-950/70 rounded-2xl p-5 border border-emerald-700/50 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-3">
          <div>
            <span className="text-[10px] font-extrabold text-emerald-400 uppercase tracking-wider">
              Hasil Simulasi Borongan Wangon ({guestCount} Porsi)
            </span>
            <div className="text-xs text-slate-300">
              Total {calculation.items.length} jenis komoditas sayuran segar &amp; bumbu
            </div>
          </div>

          <div className="text-right sm:text-right">
            <div className="text-[10px] uppercase font-bold text-slate-400">Perkiraan Biaya Bahan:</div>
            <div className="text-xl sm:text-2xl font-black text-amber-300">
              {formatRupiah(calculation.totalCost)}
            </div>
          </div>
        </div>

        {/* Commodity Chips */}
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 text-[11px]">
          {calculation.items.map((item, idx) => (
            <div
              key={idx}
              className="bg-emerald-950/50 p-2.5 rounded-xl border border-emerald-800/40 flex justify-between items-center"
            >
              <span className="text-slate-200 truncate pr-1">{item.name}</span>
              <span className="font-extrabold text-amber-300 shrink-0">{item.kg} kg</span>
            </div>
          ))}
        </div>

        {/* Action Button */}
        <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-3">
          <p className="text-[11px] text-emerald-200/70 flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
            <span>Klik tombol di samping untuk langsung mengisi formulir pemesanan di bawah.</span>
          </p>

          <button
            type="button"
            onClick={handleApplyToForm}
            className="w-full sm:w-auto bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs px-5 py-3 rounded-xl shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer shrink-0"
          >
            <ArrowDownToLine className="w-4 h-4" />
            <span>Terapkan Hasil ke Formulir ➔</span>
          </button>
        </div>
      </div>

    </div>
  );
}

