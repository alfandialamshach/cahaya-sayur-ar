'use client';

import { useCallback, useEffect, useState } from 'react';
import { CalendarClock, Pause, Play, Trash2 } from 'lucide-react';
import type { OrderRecord } from '@/src/types/order';
import {
  createSubscription,
  deleteSubscription,
  fetchMySubscriptions,
  setSubscriptionActive,
  type Subscription,
} from '@/src/services/api';
import { useToastStore } from '@/src/store/toastStore';
import { askConfirm } from '@/src/store/confirmStore';

const WEEKDAYS = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

/** Pengingat belanja mingguan: WA sehari sebelum hari antar berisi tautan "pesan lagi". Tersembunyi bila fitur mati. */
export default function SubscriptionPanel({ orders }: { orders: OrderRecord[] }) {
  const showToast = useToastStore((s) => s.showToast);
  const [enabled, setEnabled] = useState(false);
  const [items, setItems] = useState<Subscription[]>([]);
  const checkoutOrders = orders.filter((o) => o.type === 'checkout');
  const [orderId, setOrderId] = useState('');
  const [weekday, setWeekday] = useState(1);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const r = await fetchMySubscriptions();
      setEnabled(r.enabled);
      setItems(r.items);
    } catch {
      setEnabled(false); // gagal memuat: sembunyikan panel, riwayat pesanan tetap bisa dipakai
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  if (!enabled || checkoutOrders.length === 0) return null;

  const run = async (action: () => Promise<unknown>, okMsg: string) => {
    setBusy(true);
    try {
      await action();
      showToast(okMsg, 'success');
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menyimpan langganan', 'error');
    } finally {
      setBusy(false);
    }
  };

  const selectedOrder = orderId || checkoutOrders[0].id;

  return (
    <section className="bg-white rounded-3xl p-5 border border-slate-200 shadow-sm space-y-4">
      <div>
        <h2 className="text-base font-black text-slate-900 flex items-center gap-2">
          <CalendarClock className="w-5 h-5 text-emerald-700" /> Langganan Belanja Mingguan
        </h2>
        <p className="text-xs text-slate-500">
          Sehari sebelum hari antar (pukul 17.00) kami kirim WhatsApp berisi tautan untuk memesan lagi isi pesanan
          pilihan Anda. Anda tetap memeriksa keranjang dan membayar seperti biasa.
        </p>
      </div>

      {items.length > 0 && (
        <ul className="divide-y divide-slate-100 border border-slate-100 rounded-2xl">
          {items.map((s) => (
            <li key={s.id} className="p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-slate-700">
                <span className="font-bold text-slate-900">Tiap {WEEKDAYS[s.weekday]}</span> · isi pesanan {s.orderId}
                {!s.active && <span className="ml-2 font-bold text-amber-700">(dijeda)</span>}
              </span>
              <span className="flex gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    void run(
                      () => setSubscriptionActive(s.id, !s.active),
                      s.active ? 'Langganan dijeda.' : 'Langganan dilanjutkan.',
                    )
                  }
                  className="px-3 py-1.5 rounded-lg font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center gap-1 cursor-pointer disabled:opacity-60"
                >
                  {s.active ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  {s.active ? 'Jeda' : 'Lanjutkan'}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  aria-label={`Hapus langganan tiap ${WEEKDAYS[s.weekday]}`}
                  onClick={async () => {
                    if (await askConfirm(`Hapus langganan tiap ${WEEKDAYS[s.weekday]}?`, { confirmLabel: 'Ya, hapus' }))
                      void run(() => deleteSubscription(s.id), 'Langganan dihapus.');
                  }}
                  className="px-3 py-1.5 rounded-lg font-bold bg-rose-50 hover:bg-rose-100 text-rose-700 flex items-center gap-1 cursor-pointer disabled:opacity-60"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Hapus
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}

      <form
        className="flex flex-col sm:flex-row gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void run(
            () => createSubscription(selectedOrder, weekday),
            `Langganan tiap ${WEEKDAYS[weekday]} dibuat. Pengingat dikirim sehari sebelumnya.`,
          );
        }}
      >
        <label className="sr-only" htmlFor="sub-order">
          Pesanan yang diulang
        </label>
        <select
          id="sub-order"
          value={selectedOrder}
          onChange={(e) => setOrderId(e.target.value)}
          className="flex-1 min-w-0 border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold"
        >
          {checkoutOrders.map((o) => (
            <option key={o.id} value={o.id}>
              {o.id} · {(o.checkoutData?.items ?? []).map((i) => i.name).join(', ')}
            </option>
          ))}
        </select>
        <label className="sr-only" htmlFor="sub-weekday">
          Hari antar
        </label>
        <select
          id="sub-weekday"
          value={weekday}
          onChange={(e) => setWeekday(Number(e.target.value))}
          className="border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold"
        >
          {WEEKDAYS.map((d, i) => (
            <option key={d} value={i}>
              Antar tiap {d}
            </option>
          ))}
        </select>
        <button
          type="submit"
          disabled={busy}
          className="bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white rounded-xl px-4 py-2 text-xs font-bold cursor-pointer"
        >
          Buat Langganan
        </button>
      </form>
    </section>
  );
}
