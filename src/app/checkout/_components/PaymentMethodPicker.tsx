import { CreditCard, QrCode, Building2, Banknote, Wallet } from 'lucide-react';
import type { PaymentMethod } from './options';

const METHODS = [
  { id: 'qris', Icon: QrCode, title: 'QRIS / Instant', desc: 'GoPay, OVO, ShopeePay' },
  { id: 'transfer', Icon: Building2, title: 'Transfer Bank', desc: 'BCA, Mandiri, BRI' },
  { id: 'cod', Icon: Banknote, title: 'COD (Bayar Tempat)', desc: 'Bayar saat sayur sampai' },
] as const;

const DOKU_METHOD = {
  id: 'doku',
  Icon: Wallet,
  title: 'Bayar Online (DOKU)',
  desc: 'QRIS, VA bank, e-wallet, kartu',
} as const;

export default function PaymentMethodPicker({
  value,
  onChange,
  dokuEnabled = false,
}: {
  value: PaymentMethod;
  onChange: (method: PaymentMethod) => void;
  dokuEnabled?: boolean;
}) {
  const methods = dokuEnabled ? [DOKU_METHOD, ...METHODS] : METHODS;
  return (
    <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-4">
      <h2 className="font-extrabold text-slate-900 text-lg border-b border-slate-100 pb-3 flex items-center gap-2">
        <CreditCard className="w-5 h-5 text-emerald-700" />
        <span>Metode Pembayaran</span>
      </h2>

      <div className={`grid grid-cols-1 gap-3 ${dokuEnabled ? 'sm:grid-cols-2' : 'sm:grid-cols-3'}`}>
        {methods.map(({ id, Icon, title, desc }) => (
          <label
            key={id}
            className={`p-4 rounded-2xl border-2 transition-all cursor-pointer flex flex-col items-center text-center space-y-2 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-emerald-500 has-[:focus-visible]:ring-offset-2 ${
              value === id ? 'border-emerald-600 bg-emerald-50/60 shadow-md' : 'border-slate-200 hover:border-slate-300'
            }`}
          >
            <input
              type="radio"
              name="payment"
              value={id}
              checked={value === id}
              onChange={() => onChange(id)}
              className="sr-only"
            />
            <Icon className="w-7 h-7 text-emerald-700" />
            <div>
              <div className="font-extrabold text-slate-900 text-xs">{title}</div>
              <div className="text-[10px] text-slate-500">{desc}</div>
            </div>
          </label>
        ))}
      </div>
    </div>
  );
}
