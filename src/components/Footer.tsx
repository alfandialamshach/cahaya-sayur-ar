import Link from 'next/link';
import Image from 'next/image';
import {
  MapPin,
  Phone,
  Clock,
  ShieldCheck,
  Truck,
  Heart,
  Navigation,
  ExternalLink,
  Handshake,
  Search,
} from 'lucide-react';

export default function Footer() {
  const searchPlace = 'Cahaya Sayur AR, Kalipetung, Klapagading, Wangon, Banyumas';
  const mapEmbedUrl = `https://maps.google.com/maps?q=${encodeURIComponent(searchPlace)}&t=&z=15&ie=UTF8&iwloc=&output=embed`;
  const mapDirectUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(searchPlace)}`;

  return (
    <footer className="bg-slate-900 text-slate-300 pt-14 pb-8 border-t border-slate-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 pb-10 border-b border-slate-800">
          {/* Left Column: Brand & Layanan Pelanggan */}
          <div className="lg:col-span-6 space-y-6">
            <Link href="/" className="inline-block">
              <Image
                src="/logo.png"
                alt="Cahaya Sayur AR"
                width={160}
                height={54}
                className="h-12 w-auto object-contain"
                style={{ mixBlendMode: 'screen' }}
              />
            </Link>

            {/* Layanan Pelanggan */}
            <div className="space-y-3">
              <h2 className="text-white font-bold text-base tracking-wide">Layanan Pelanggan &amp; Kemitraan</h2>
              <ul className="space-y-3 text-sm text-slate-400">
                <li className="flex items-start gap-2.5">
                  <MapPin className="w-4 h-4 text-emerald-400 shrink-0 mt-1" />
                  <span>Kalipetung, Klapagading, Kec. Wangon, Kabupaten Banyumas, Jawa Tengah 53176</span>
                </li>
                <li className="flex items-center gap-2.5">
                  <Phone className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>0813-2999-0699 (WhatsApp CS &amp; Kemitraan)</span>
                </li>
                <li className="flex items-center gap-2.5">
                  <Clock className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>Setiap Hari: 05:00 - 20:00 WIB</span>
                </li>
              </ul>
            </div>

            {/* Navigasi Cepat */}
            <div className="pt-2">
              <p className="text-xs uppercase tracking-wider text-slate-400 font-bold mb-2">Navigasi Utama</p>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs font-medium text-slate-400">
                <Link href="/" className="inline-block py-1.5 hover:text-emerald-400 transition-colors">
                  Beranda
                </Link>
                <Link href="/produk" className="inline-block py-1.5 hover:text-emerald-400 transition-colors">
                  Katalog Sayur
                </Link>
                <Link href="/pesanan-hajatan" className="inline-block py-1.5 hover:text-emerald-400 transition-colors">
                  Paket Hajatan
                </Link>
                <Link
                  href="/lacak"
                  className="py-1.5 hover:text-emerald-400 transition-colors text-emerald-400 font-semibold inline-flex items-center gap-1"
                >
                  <Search className="w-3.5 h-3.5" /> Lacak Pesanan
                </Link>
                <Link href="/tentang" className="inline-block py-1.5 hover:text-emerald-400 transition-colors">
                  Tentang Kami
                </Link>
                <Link
                  href="/admin"
                  className="inline-block py-1.5 hover:text-slate-300 transition-colors text-slate-400"
                >
                  Portal Petugas
                </Link>
              </div>
            </div>

            <div className="flex items-center gap-3 pt-1 flex-wrap">
              <div className="flex items-center gap-1.5 text-xs text-emerald-400 font-medium bg-emerald-950/60 px-3 py-1.5 rounded-full border border-emerald-800/50">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                <span>100% Segar &amp; Alami</span>
              </div>
              <div className="flex items-center gap-1.5 text-xs text-teal-400 font-medium bg-teal-950/60 px-3 py-1.5 rounded-full border border-teal-800/50">
                <Truck className="w-4 h-4 text-teal-400" />
                <span>Area Wangon &amp; Sekitarnya</span>
              </div>
              <Link
                href="/tentang"
                className="flex items-center gap-1.5 text-xs text-amber-300 font-medium bg-amber-950/60 px-3 py-1.5 rounded-full border border-amber-800/50 hover:bg-amber-900/60 transition-colors"
              >
                <Handshake className="w-4 h-4 text-amber-400" />
                <span>Mitra Pemasok &amp; Kuliner</span>
              </Link>
            </div>
          </div>

          {/* Right Column: Maps Section */}
          <div className="lg:col-span-6 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-white font-bold text-base tracking-wide flex items-center gap-2">
                <Navigation className="w-4 h-4 text-emerald-400" />
                <span>Lokasi Toko Cahaya Sayur AR</span>
              </h2>
              <a
                href={mapDirectUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs text-emerald-400 hover:text-emerald-300 font-semibold inline-flex items-center gap-1 transition-colors"
              >
                <span>Buka Maps</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>

            <div className="relative w-full h-56 sm:h-60 rounded-2xl overflow-hidden border border-slate-700 shadow-lg bg-slate-800">
              <iframe
                title="Peta Lokasi Cahaya Sayur AR Kalipetung Wangon"
                src={mapEmbedUrl}
                width="100%"
                height="100%"
                style={{ border: 0 }}
                allowFullScreen={false}
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
                className="w-full h-full grayscale-[20%] contrast-[105%] hover:grayscale-0 transition-all duration-300"
              />
            </div>
            <p className="text-[11px] text-slate-400 font-medium flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5 text-rose-500 shrink-0" />
              <span>Lokasi: Kalipetung, Klapagading, Kec. Wangon, Banyumas</span>
            </p>
          </div>
        </div>

        {/* Bottom copyright */}
        <div className="pt-8 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-400 gap-4">
          <p>&copy; {new Date().getFullYear()} Cahaya Sayur AR. Hak Cipta Dilindungi Undang-Undang.</p>
          <div className="flex items-center gap-1">
            <span>Dibuat dengan</span>
            <Heart className="w-3.5 h-3.5 text-rose-500 fill-rose-500" />
            <span>untuk keluarga sehat Wangon.</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
