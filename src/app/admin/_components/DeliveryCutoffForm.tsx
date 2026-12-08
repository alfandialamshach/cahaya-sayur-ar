'use client';

import { useState } from 'react';
import { useToastStore } from '@/src/store/toastStore';
import { useStoreSettings } from '@/src/store/settingsStore';
import type { SlotCutoff } from '@/src/services/api';

const SLOTS = [
  { id: 'subuh', label: 'Subuh (05:30 - 07:00)' },
  { id: 'pagi', label: 'Pagi (08:30 - 10:30)' },
  { id: 'sore', label: 'Sore (15:30 - 17:00)' },
];
const field =
  'w-full bg-slate-900 border border-slate-700 text-white rounded-xl px-3 py-2 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none';

export default function DeliveryCutoffForm() {
  const showToast = useToastStore((state) => state.showToast);
  const { deliveryCutoffs, setDeliveryCutoffs } = useStoreSettings();
  const [draft, setDraft] = useState(deliveryCutoffs);

  // Isi ulang hanya bila nilainya berubah: muat ulang pengaturan tidak boleh menghapus isian yang belum disimpan.
  const saved = JSON.stringify(deliveryCutoffs);
  const [prev, setPrev] = useState(saved);
  if (prev !== saved) {
    setPrev(saved);
    setDraft(deliveryCutoffs);
  }

  const change = (slot: string, patch: Partial<SlotCutoff>) =>
    setDraft({ ...draft, [slot]: { ...(draft[slot] ?? { time: '', daysBefore: 0 }), ...patch } });

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const filled = Object.fromEntries(Object.entries(draft).filter(([, c]) => c.time));
    if (await setDeliveryCutoffs(filled)) showToast('Batas jam pesan disimpan', 'success');
  };

  return (
    <details className="rounded-2xl p-4 sm:p-5 border border-slate-700/80 bg-slate-800/90">
      <summary className="cursor-pointer text-sm sm:text-base font-bold text-white">Batas Jam Pesan</summary>
      <form onSubmit={save} className="mt-3 space-y-3">
        <p className="text-xs text-slate-400">
          Pembeli melihat tanggal antar sesuai batas ini. Kosongkan jam bila slot tidak perlu tanggal.
        </p>
        {SLOTS.map(({ id, label }) => (
          <fieldset key={id} className="grid grid-cols-1 sm:grid-cols-3 gap-2 sm:items-center">
            <legend className="sr-only">{label}</legend>
            <span className="text-xs font-bold text-slate-300">{label}</span>
            <input
              type="time"
              aria-label={`Batas jam ${label}`}
              value={draft[id]?.time ?? ''}
              onChange={(e) => change(id, { time: e.target.value })}
              className={field}
            />
            <select
              aria-label={`Batas hari ${label}`}
              value={draft[id]?.daysBefore ?? 0}
              onChange={(e) => change(id, { daysBefore: Number(e.target.value) })}
              className={field}
            >
              <option value={0}>di hari pengantaran</option>
              <option value={1}>sehari sebelumnya (H-1)</option>
              <option value={2}>dua hari sebelumnya (H-2)</option>
              <option value={3}>tiga hari sebelumnya (H-3)</option>
            </select>
          </fieldset>
        ))}
        <button
          type="submit"
          className="w-full sm:w-auto bg-emerald-700 hover:bg-emerald-500 text-white font-bold px-5 py-2.5 rounded-xl text-xs cursor-pointer"
        >
          Simpan Batas Jam
        </button>
      </form>
    </details>
  );
}
