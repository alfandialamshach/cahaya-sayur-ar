'use client';

import { useEffect, useState } from 'react';
import { BellRing } from 'lucide-react';
import { fetchStockAlertsEnabled, subscribeStockAlert } from '@/src/services/api';
import { useCustomerAuthStore } from '@/src/store/customerAuthStore';
import { useUserProfileStore } from '@/src/store/userProfileStore';

/** "Kabari saya saat stok ada": tampil hanya bila backend bisa mengirim WhatsApp. */
export default function StockAlertForm({ productId }: { productId: number }) {
  const [enabled, setEnabled] = useState(false);
  const knownPhone = useCustomerAuthStore((s) => s.customer?.phone) || useUserProfileStore.getState().profile?.whatsapp;
  const [whatsapp, setWhatsapp] = useState(knownPhone ?? '');
  const [state, setState] = useState<{ kind: 'idle' | 'sending' | 'done' | 'error'; msg?: string }>({ kind: 'idle' });

  useEffect(() => {
    void fetchStockAlertsEnabled().then(setEnabled);
  }, []);

  if (!enabled) return null;
  if (state.kind === 'done') {
    return (
      <p role="status" className="text-xs font-semibold text-emerald-700 text-center">
        {state.msg}
      </p>
    );
  }

  return (
    <form
      className="flex flex-col sm:flex-row gap-2"
      onSubmit={async (e) => {
        e.preventDefault();
        setState({ kind: 'sending' });
        try {
          setState({ kind: 'done', msg: await subscribeStockAlert(productId, whatsapp) });
        } catch (err) {
          setState({ kind: 'error', msg: err instanceof Error ? err.message : 'Gagal menyimpan permintaan' });
        }
      }}
    >
      <label htmlFor="stock-alert-wa" className="sr-only">
        Nomor WhatsApp untuk kabar stok
      </label>
      <input
        id="stock-alert-wa"
        type="tel"
        inputMode="tel"
        required
        value={whatsapp}
        onChange={(e) => setWhatsapp(e.target.value)}
        placeholder="Nomor WhatsApp, mis. 0812..."
        className="flex-1 min-w-0 border border-slate-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
      />
      <button
        type="submit"
        disabled={state.kind === 'sending'}
        className="bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white rounded-xl px-4 py-2.5 text-sm font-bold flex items-center justify-center gap-1.5 cursor-pointer"
      >
        <BellRing className="w-4 h-4" /> Kabari saya saat stok ada
      </button>
      {state.kind === 'error' && (
        <p role="alert" className="text-xs text-rose-600 sm:basis-full">
          {state.msg}
        </p>
      )}
    </form>
  );
}
