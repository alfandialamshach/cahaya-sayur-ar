'use client';

import { useEffect, useRef } from 'react';
import { useConfirmStore } from '@/src/store/confirmStore';

/** Dialog konfirmasi tunggal; pasang sekali di halaman yang memakai askConfirm. */
export default function ConfirmHost() {
  const request = useConfirmStore((s) => s.request);
  const answer = useConfirmStore((s) => s.answer);
  const cancelRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!request) return;
    cancelRef.current?.focus(); // fokus awal di "Batal": Enter tidak sengaja tidak menghapus apa pun
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && answer(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [request, answer]);

  if (!request) return null;

  return (
    <div
      className="fixed inset-0 z-[60] bg-slate-950/70 backdrop-blur-sm overflow-y-auto"
      onClick={() => answer(false)}
    >
      <div className="min-h-full flex items-center justify-center p-4">
        <div
          role="alertdialog"
          aria-modal="true"
          aria-describedby="confirm-message"
          onClick={(e) => e.stopPropagation()}
          className="bg-slate-800 border border-slate-700 rounded-2xl p-6 max-w-sm w-full space-y-5 shadow-2xl"
        >
          <p id="confirm-message" className="text-sm font-semibold text-slate-100 leading-relaxed">
            {request.message}
          </p>
          <div className="flex justify-end gap-2">
            <button
              ref={cancelRef}
              type="button"
              onClick={() => answer(false)}
              className="px-4 py-2 rounded-xl bg-slate-700 hover:bg-slate-600 text-slate-100 text-xs font-bold cursor-pointer"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={() => answer(true)}
              className={`px-4 py-2 rounded-xl text-white text-xs font-extrabold cursor-pointer ${
                request.danger ? 'bg-rose-600 hover:bg-rose-500' : 'bg-emerald-600 hover:bg-emerald-500'
              }`}
            >
              {request.confirmLabel}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
