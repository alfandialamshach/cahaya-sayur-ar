import { Sun, Clock, Truck } from 'lucide-react';
import type { DeliverySlot } from './options';

const SLOTS = [
  {
    id: 'subuh',
    Icon: Sun,
    iconBox: 'bg-emerald-700 text-white',
    badgeCls: 'text-emerald-800 bg-emerald-100',
    badge: 'Subuh Segar',
    time: '05:30 - 07:00 WIB',
    desc: 'Pas untuk masak sarapan keluarga',
  },
  {
    id: 'pagi',
    Icon: Truck,
    iconBox: 'bg-amber-500 text-slate-950',
    badgeCls: 'text-amber-800 bg-amber-100',
    badge: 'Pagi Nyaman',
    time: '08:30 - 10:30 WIB',
    desc: 'Belanja santai harian Wangon',
  },
  {
    id: 'sore',
    Icon: Clock,
    iconBox: 'bg-teal-600 text-white',
    badgeCls: 'text-teal-800 bg-teal-100',
    badge: 'Sore Hari',
    time: '15:30 - 17:00 WIB',
    desc: 'Persiapan masak makan malam',
  },
] as const;

export default function DeliverySlotPicker({
  value,
  onChange,
}: {
  value: DeliverySlot;
  onChange: (slot: DeliverySlot) => void;
}) {
  return (
    <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-4">
      <h2 className="font-extrabold text-slate-900 text-lg border-b border-slate-100 pb-3 flex items-center gap-2">
        <Clock className="w-5 h-5 text-emerald-700" />
        <span>Pilihan Slot Jam Pengantaran</span>
      </h2>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        {SLOTS.map(({ id, Icon, iconBox, badgeCls, badge, time, desc }) => (
          <label
            key={id}
            className={`p-4 rounded-2xl border-2 transition-all cursor-pointer flex flex-col justify-between gap-3 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-emerald-500 has-[:focus-visible]:ring-offset-2 ${
              value === id
                ? 'border-emerald-600 bg-emerald-50/60 shadow-md ring-1 ring-emerald-500'
                : 'border-slate-200 hover:border-slate-300 bg-white'
            }`}
          >
            <div className="flex items-center gap-2.5">
              <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 shadow-sm ${iconBox}`}>
                <Icon className="w-4 h-4" />
              </div>
              <span className={`text-[11px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md ${badgeCls}`}>
                {badge}
              </span>
            </div>
            <input
              type="radio"
              name="deliveryTime"
              value={id}
              checked={value === id}
              onChange={() => onChange(id)}
              className="sr-only"
            />
            <div>
              <div className="font-extrabold text-slate-900 text-sm">{time}</div>
              <div className="text-[11px] text-slate-500 mt-0.5">{desc}</div>
            </div>
          </label>
        ))}
      </div>
    </div>
  );
}
