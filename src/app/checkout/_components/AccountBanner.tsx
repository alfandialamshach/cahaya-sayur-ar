import Link from 'next/link';
import SafeImage from '@/src/components/SafeImage';

interface Customer {
  fullName: string;
  email: string;
  avatar?: string;
}

/** Lencana akun yang sedang masuk, atau ajakan masuk / daftar. */
export default function AccountBanner({ customer }: { customer: Customer | null }) {
  if (customer) {
    return (
      <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 sm:p-5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl overflow-hidden border border-emerald-400 bg-white shrink-0">
            {customer.avatar ? (
              <SafeImage
                src={customer.avatar}
                alt={customer.fullName}
                width={44}
                height={44}
                className="object-cover w-full h-full"
                unoptimized
              />
            ) : (
              <div className="w-full h-full bg-emerald-700 text-white font-bold flex items-center justify-center text-sm">
                {customer.fullName.charAt(0)}
              </div>
            )}
          </div>
          <div>
            <div className="text-[11px] font-bold text-emerald-800">Masuk sebagai</div>
            <div className="text-sm font-bold text-slate-900">{customer.fullName}</div>
            <div className="text-xs text-slate-500">{customer.email}</div>
          </div>
        </div>
        <Link href="/pesanan-saya" className="text-xs font-bold text-emerald-700 hover:underline shrink-0">
          Pesanan Saya &rarr;
        </Link>
      </div>
    );
  }

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
      <div>
        <p className="text-xs font-bold text-slate-800">Sudah punya akun?</p>
        <p className="text-[11px] text-slate-500">
          Masuk untuk mengisi otomatis data penerima &amp; memantau status pesanan.
        </p>
      </div>
      <Link
        href="/login?redirect=/checkout"
        className="bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 px-3.5 py-2 rounded-xl text-xs font-bold transition-colors whitespace-nowrap"
      >
        Masuk / Daftar
      </Link>
    </div>
  );
}
