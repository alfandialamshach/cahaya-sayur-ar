'use client';

import { useState } from 'react';
import { useToastStore } from '@/src/store/toastStore';
import { useStoreSettings } from '@/src/store/settingsStore';
import { Check, Power } from 'lucide-react';

export default function StoreStatusForm() {
  const showToast = useToastStore((state) => state.showToast);
  const { isClosed, closedNotice, setStoreStatus } = useStoreSettings();
  const [storeClosedState, setStoreClosedState] = useState(isClosed);
  const [closedNoticeInput, setClosedNoticeInput] = useState(closedNotice);

  const [prevIsClosed, setPrevIsClosed] = useState(isClosed);
  const [prevNotice, setPrevNotice] = useState(closedNotice);
  if (prevIsClosed !== isClosed || prevNotice !== closedNotice) {
    setPrevIsClosed(isClosed);
    setPrevNotice(closedNotice);
    setStoreClosedState(isClosed);
    setClosedNoticeInput(closedNotice);
  }

  const handleSaveStoreStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!(await setStoreStatus(storeClosedState, closedNoticeInput))) return;
    if (storeClosedState) {
      showToast('Status toko diubah ke LIBUR', 'warning');
    } else {
      showToast('Status toko diubah ke BUKA', 'success');
    }
  };

  return (
    <form
      onSubmit={handleSaveStoreStatus}
      className={`rounded-2xl p-4 sm:p-5 border shadow-sm space-y-4 transition-colors ${
        storeClosedState ? 'bg-rose-950/40 border-rose-800/80' : 'bg-slate-800/90 border-slate-700/80'
      }`}
    >
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <div
            className={`w-11 h-11 rounded-xl flex items-center justify-center text-white shrink-0 ${
              storeClosedState ? 'bg-rose-600' : 'bg-emerald-500'
            }`}
          >
            <Power className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h2 className="text-sm sm:text-base font-black text-white">
              Status Toko:{' '}
              <span className={storeClosedState ? 'text-rose-300' : 'text-emerald-300'}>
                {storeClosedState ? 'Sedang Libur' : 'Buka'}
              </span>
            </h2>
            <p className="text-xs text-slate-400">Saat libur, pengumuman tampil di semua halaman pembeli.</p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 md:w-72 shrink-0" role="group" aria-label="Pilih status toko">
          <button
            type="button"
            onClick={() => setStoreClosedState(false)}
            aria-pressed={!storeClosedState}
            className={`px-4 py-2.5 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
              !storeClosedState
                ? 'bg-emerald-500 text-white shadow-lg shadow-emerald-500/30'
                : 'bg-slate-700 text-slate-400 hover:bg-slate-600'
            }`}
          >
            Buka
          </button>
          <button
            type="button"
            onClick={() => setStoreClosedState(true)}
            aria-pressed={storeClosedState}
            className={`px-4 py-2.5 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
              storeClosedState
                ? 'bg-rose-600 text-white shadow-lg shadow-rose-500/30'
                : 'bg-slate-700 text-slate-400 hover:bg-slate-600'
            }`}
          >
            Libur
          </button>
        </div>
      </div>

      {storeClosedState && (
        <div className="space-y-2">
          <label htmlFor="closed-notice" className="block text-xs font-bold text-rose-200">
            Pesan pengumuman libur (tampil ke pembeli)
          </label>
          <textarea
            id="closed-notice"
            value={closedNoticeInput}
            onChange={(e) => setClosedNoticeInput(e.target.value)}
            rows={2}
            placeholder="Contoh: Toko libur panen sampai hari Senin."
            className="w-full bg-slate-900 border border-rose-800/80 text-white rounded-xl p-3 text-sm focus:ring-2 focus:ring-rose-500 focus:outline-none"
          />
        </div>
      )}

      <button
        type="submit"
        className="w-full sm:w-auto sm:ml-auto bg-emerald-700 hover:bg-emerald-500 text-white font-extrabold px-5 py-2.5 rounded-xl text-xs flex items-center justify-center gap-2 shadow-md shadow-emerald-600/30 transition-all cursor-pointer"
      >
        <Check className="w-4 h-4" />
        <span>Simpan Status Toko</span>
      </button>
    </form>
  );
}
