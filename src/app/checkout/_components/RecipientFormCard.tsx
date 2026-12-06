import { Truck } from 'lucide-react';
import { SHIPPING_ZONES } from '@/src/utils/shipping';
import { formatRupiah } from '@/src/utils/format';
import type { RecipientForm, RecipientErrors } from './options';

const INPUT =
  'w-full px-4 py-2.5 bg-slate-50 border text-sm rounded-xl font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500';

interface Zone {
  name: string;
  baseFee: number;
  description: string;
}

export default function RecipientFormCard({
  form,
  errors,
  onChange,
  zone,
}: {
  form: RecipientForm;
  errors: RecipientErrors;
  onChange: <K extends keyof RecipientForm>(field: K, value: RecipientForm[K]) => void;
  zone: Zone;
}) {
  // Atribut yang menghubungkan input dengan pesan galatnya (pembaca layar) dan menandai bidang bermasalah.
  const field = (name: keyof RecipientForm) => ({
    id: `field-${name}`,
    'aria-invalid': errors[name] ? (true as const) : undefined,
    'aria-describedby': errors[name] ? `error-${name}` : undefined,
    className: `${INPUT} ${errors[name] ? 'border-rose-400 bg-rose-50/50' : 'border-slate-200'}`,
  });
  const error = (name: keyof RecipientForm) =>
    errors[name] ? (
      <p id={`error-${name}`} role="alert" className="text-[11px] font-semibold text-rose-600">
        {errors[name]}
      </p>
    ) : null;

  return (
    <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-5">
      <h2 className="font-extrabold text-slate-900 text-lg border-b border-slate-100 pb-3 flex items-center gap-2">
        <Truck className="w-5 h-5 text-emerald-700" />
        <span>Alamat Pengiriman &amp; Penerima</span>
      </h2>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label htmlFor="field-fullName" className="text-xs font-bold text-slate-700">
            Nama Lengkap *
          </label>
          <input
            type="text"
            required
            placeholder="Contoh: Budi Santoso"
            autoComplete="name"
            value={form.fullName}
            onChange={(e) => onChange('fullName', e.target.value)}
            {...field('fullName')}
          />
          {error('fullName')}
        </div>

        <div className="space-y-1.5">
          <label htmlFor="field-whatsapp" className="text-xs font-bold text-slate-700">
            Nomor WhatsApp *
          </label>
          <input
            type="tel"
            required
            placeholder="Contoh: 081329990699"
            autoComplete="tel"
            inputMode="tel"
            value={form.whatsapp}
            onChange={(e) => onChange('whatsapp', e.target.value)}
            {...field('whatsapp')}
          />
          {error('whatsapp')}
        </div>
      </div>

      <div className="space-y-1.5">
        <label htmlFor="field-zoneId" className="text-xs font-bold text-slate-700">
          Wilayah / Jarak Pengiriman *
        </label>
        <div className="relative">
          <select
            id="field-zoneId"
            value={form.zoneId}
            onChange={(e) => onChange('zoneId', e.target.value)}
            className="w-full px-4 py-2.5 bg-emerald-50/60 border border-emerald-200 text-sm rounded-xl font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
          >
            {SHIPPING_ZONES.map((z) => (
              <option key={z.id} value={z.id}>
                {z.name}
              </option>
            ))}
          </select>
        </div>
        <p className="text-xs font-bold text-slate-800">
          {zone.name} · tarif normal {formatRupiah(zone.baseFee)}
        </p>
        <p className="text-[11px] text-slate-500">{zone.description}</p>
      </div>

      <div className="space-y-1.5">
        <label htmlFor="field-address" className="text-xs font-bold text-slate-700">
          Alamat Lengkap (Jalan, No. Rumah, RT/RW) *
        </label>
        <textarea
          required
          rows={2}
          placeholder="Contoh: Kalipetung, RT 01/RW 02, Klapagading"
          autoComplete="street-address"
          value={form.address}
          onChange={(e) => onChange('address', e.target.value)}
          {...field('address')}
          className={`${field('address').className} resize-none`}
        />
        {error('address')}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <label htmlFor="field-subDistrict" className="text-xs font-bold text-slate-700">
            Kecamatan *
          </label>
          <input
            type="text"
            required
            placeholder="Contoh: Wangon"
            autoComplete="address-level3"
            value={form.subDistrict}
            onChange={(e) => onChange('subDistrict', e.target.value)}
            {...field('subDistrict')}
          />
          {error('subDistrict')}
        </div>

        <div className="space-y-1.5">
          <label htmlFor="field-city" className="text-xs font-bold text-slate-700">
            Kota / Kabupaten *
          </label>
          <input
            type="text"
            required
            placeholder="Contoh: Kabupaten Banyumas"
            autoComplete="address-level2"
            value={form.city}
            onChange={(e) => onChange('city', e.target.value)}
            {...field('city')}
          />
          {error('city')}
        </div>
      </div>

      <div className="space-y-1.5">
        <label htmlFor="field-notes" className="text-xs font-bold text-slate-700">
          Catatan Pesanan (Opsional)
        </label>
        <input
          id="field-notes"
          type="text"
          placeholder="Contoh: Tolong pilihkan wortel ukuran besar, titip di sekuriti"
          value={form.notes}
          onChange={(e) => onChange('notes', e.target.value)}
          className={`${INPUT} border-slate-200`}
        />
      </div>
    </div>
  );
}
