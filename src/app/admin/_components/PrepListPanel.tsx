'use client';

import { useMemo } from 'react';
import { ClipboardList, Copy } from 'lucide-react';
import type { OrderRecord } from '@/src/types/order';
import { buildPrepList, prepListText } from '@/src/utils/prepList';
import { useToastStore } from '@/src/store/toastStore';

/** Rekap barang yang harus disiapkan dari pesanan PENDING + DIPROSES, untuk belanja ke pemasok dan packing. */
export default function PrepListPanel({ orders }: { orders: OrderRecord[] }) {
  const showToast = useToastStore((s) => s.showToast);
  const list = useMemo(() => buildPrepList(orders), [orders]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(prepListText(list));
      showToast('Rekap belanja disalin. Tempel ke WhatsApp pemasok atau kurir.', 'success');
    } catch {
      showToast('Gagal menyalin rekap. Salin manual dari tabel.', 'error');
    }
  };

  return (
    <details className="bg-slate-800/90 border border-slate-700/80 rounded-2xl shadow-sm group">
      <summary className="cursor-pointer list-none p-4 flex items-center justify-between gap-3">
        <span className="flex items-center gap-2 text-sm font-bold text-white">
          <ClipboardList className="w-4 h-4 text-emerald-400" />
          Rekap Belanja &amp; Persiapan
          <span className="text-xs font-semibold text-slate-400">
            ({list.rows.length} jenis barang dari {list.orderCount} pesanan aktif)
          </span>
        </span>
        <span className="text-xs font-semibold text-emerald-400 group-open:hidden">Lihat</span>
        <span className="text-xs font-semibold text-slate-400 hidden group-open:inline">Tutup</span>
      </summary>

      <div className="px-4 pb-4 space-y-3">
        {list.rows.length === 0 ? (
          <p className="text-xs text-slate-400">Belum ada pesanan PENDING atau DIPROSES yang perlu disiapkan.</p>
        ) : (
          <>
            <div className="overflow-x-auto rounded-xl border border-slate-700">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-900 text-slate-400 uppercase">
                  <tr>
                    <th scope="col" className="px-3 py-2 font-bold">
                      Barang
                    </th>
                    <th scope="col" className="px-3 py-2 font-bold text-right">
                      Total
                    </th>
                    {list.slots.map((s) => (
                      <th key={s} scope="col" className="px-3 py-2 font-bold text-right whitespace-nowrap">
                        {s}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-700/70 text-slate-200">
                  {list.rows.map((r) => (
                    <tr key={`${r.name}|${r.unit}`}>
                      <td className="px-3 py-2">
                        <span className="font-semibold text-white">{r.name}</span>{' '}
                        <span className="text-slate-400">({r.unit})</span>
                      </td>
                      <td className="px-3 py-2 text-right font-black text-emerald-400">{r.total}</td>
                      {list.slots.map((s) => (
                        <td key={s} className="px-3 py-2 text-right">
                          {r.bySlot[s] ?? '–'}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <p className="text-[11px] text-slate-400">
                Dihitung dari pesanan PENDING dan DIPROSES.
                {list.hajatanCount > 0 &&
                  ` ${list.hajatanCount} request hajatan aktif tidak dijumlahkan (rinciannya teks bebas).`}
              </p>
              <button
                type="button"
                onClick={copy}
                className="bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl px-3 py-2 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" /> Salin teks untuk WhatsApp
              </button>
            </div>
          </>
        )}
      </div>
    </details>
  );
}
