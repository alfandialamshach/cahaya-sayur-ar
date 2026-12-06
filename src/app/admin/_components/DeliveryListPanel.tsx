'use client';

import { useMemo } from 'react';
import { Truck, Copy, Printer, MapPin } from 'lucide-react';
import type { OrderRecord } from '@/src/types/order';
import { buildDeliveryList, deliveryListText, type DeliveryGroup } from '@/src/utils/deliveryList';
import { useToastStore } from '@/src/store/toastStore';

/** Halaman cetak dibangun lewat DOM + textContent: nama/alamat ketikan pembeli tidak pernah ditafsirkan sebagai HTML. */
function printDeliveryList(groups: DeliveryGroup[]): boolean {
  const w = window.open('', '_blank');
  if (!w) return false;
  const doc = w.document;
  const el = <K extends keyof HTMLElementTagNameMap>(tag: K, text?: string) => {
    const e = doc.createElement(tag);
    if (text !== undefined) e.textContent = text;
    return e;
  };
  doc.title = 'Daftar Antar Kurir';
  const style = el('style');
  style.textContent =
    'body{font-family:sans-serif;font-size:12px;margin:16px}h2{margin:16px 0 6px}table{width:100%;border-collapse:collapse}' +
    'td,th{border:1px solid #999;padding:4px 6px;text-align:left;vertical-align:top}th{background:#eee}';
  doc.head.appendChild(style);
  doc.body.appendChild(el('h1', `Daftar Antar Kurir - ${new Date().toLocaleDateString('id-ID')}`));
  for (const g of groups) {
    doc.body.appendChild(el('h2', `${g.slot} (${g.stops.length} antaran)`));
    const table = el('table');
    const head = el('tr');
    for (const h of ['#', 'Penerima', 'Alamat', 'Pembayaran', 'Catatan', 'Paraf']) head.appendChild(el('th', h));
    table.appendChild(head);
    g.stops.forEach((s, i) => {
      const tr = el('tr');
      for (const c of [String(i + 1), `${s.name}\n${s.whatsapp}\n${s.id}`, s.address, s.payment, s.notes, ''])
        tr.appendChild(el('td', c)).style.whiteSpace = 'pre-line';
      table.appendChild(tr);
    });
    doc.body.appendChild(table);
  }
  w.print();
  return true;
}

/** Daftar antar untuk kurir dari pesanan DIPROSES: per slot, urut zona, dengan instruksi uang dan tautan Maps. */
export default function DeliveryListPanel({ orders }: { orders: OrderRecord[] }) {
  const showToast = useToastStore((s) => s.showToast);
  const groups = useMemo(() => buildDeliveryList(orders), [orders]);
  const total = groups.reduce((n, g) => n + g.stops.length, 0);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(deliveryListText(groups));
      showToast('Daftar antar disalin. Tempel ke WhatsApp kurir.', 'success');
    } catch {
      showToast('Gagal menyalin daftar antar.', 'error');
    }
  };

  return (
    <details className="bg-slate-800/90 border border-slate-700/80 rounded-2xl shadow-sm group">
      <summary className="cursor-pointer list-none p-4 flex items-center justify-between gap-3">
        <span className="flex items-center gap-2 text-sm font-bold text-white">
          <Truck className="w-4 h-4 text-emerald-400" />
          Daftar Antar Kurir
          <span className="text-xs font-semibold text-slate-400">({total} pesanan DIPROSES)</span>
        </span>
        <span className="text-xs font-semibold text-emerald-400 group-open:hidden">Lihat</span>
        <span className="text-xs font-semibold text-slate-400 hidden group-open:inline">Tutup</span>
      </summary>

      <div className="px-4 pb-4 space-y-4">
        {total === 0 ? (
          <p className="text-xs text-slate-400">
            Belum ada pesanan DIPROSES. Ubah status pesanan ke DIPROSES saat siap diantar (pembeli juga dikabari lewat
            WA bila gateway aktif).
          </p>
        ) : (
          <>
            {groups.map((g) => (
              <div key={g.slot} className="space-y-2">
                <h3 className="text-xs font-black uppercase text-emerald-400">
                  {g.slot} · {g.stops.length} antaran
                </h3>
                <ol className="space-y-2">
                  {g.stops.map((s, i) => (
                    <li
                      key={s.id}
                      className="bg-slate-900 border border-slate-700 rounded-xl p-3 text-xs text-slate-300 space-y-1"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-bold text-white">
                          {i + 1}. {s.name} <span className="font-semibold text-slate-400">· {s.whatsapp}</span>
                        </span>
                        <span className="font-bold text-amber-300">{s.payment}</span>
                      </div>
                      <p className="break-words">{s.address}</p>
                      {s.notes && <p className="text-slate-400 break-words">Catatan: {s.notes}</p>}
                      <a
                        href={s.mapsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-semibold text-emerald-400 hover:underline"
                      >
                        <MapPin className="w-3.5 h-3.5" /> Buka di Maps
                      </a>
                    </li>
                  ))}
                </ol>
              </div>
            ))}
            <div className="flex flex-col sm:flex-row justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  if (!printDeliveryList(groups)) showToast('Izinkan pop-up untuk mencetak daftar antar.', 'error');
                }}
                className="bg-slate-900 border border-slate-700 hover:border-emerald-500 text-slate-200 rounded-xl px-3 py-2 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" /> Cetak
              </button>
              <button
                type="button"
                onClick={copy}
                className="bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl px-3 py-2 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" /> Salin untuk WhatsApp kurir
              </button>
            </div>
          </>
        )}
      </div>
    </details>
  );
}
