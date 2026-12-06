import Link from 'next/link';
import Image from 'next/image';
import { Metadata } from 'next';
import Button from '@/src/components/Button';
import PartnerSection from '@/src/components/PartnerSection';
import { Leaf, Heart, Truck, ArrowRight, Smile, MapPin, Check } from 'lucide-react';
import { storeWhatsappUrl } from '@/src/utils/contact';

export const metadata: Metadata = {
  title: 'Tentang Kami — Cahaya Sayur AR Wangon',
  description:
    'Mengenal Cahaya Sayur AR, penyedia sayuran segar & kebutuhan dapur harian untuk warga Wangon dan sekitarnya.',
};

export default function AboutPage() {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-16">
      {/* Hero Header */}
      <div className="text-center max-w-3xl mx-auto space-y-4">
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold">
          <Leaf className="w-4 h-4 text-emerald-700" />
          <span>Satu Tempat untuk Dapur Anda</span>
        </div>
        <h1 className="text-3xl sm:text-5xl font-black text-slate-900 tracking-tight leading-tight">
          Hadir Menyediakan Sayur Segar &amp; Bumbu Dapur Harian
        </h1>
        <p className="text-slate-600 text-base sm:text-lg leading-relaxed">
          Berpusat di <strong>Kalipetung, Klapagading, Kec. Wangon</strong>, Cahaya Sayur AR hadir untuk membantu warga
          Wangon &amp; sekitarnya mendapatkan kebutuhan dapur segar setiap hari dengan mudah dan praktis.
        </p>
      </div>

      {/* Natural Story Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center bg-white rounded-3xl p-8 sm:p-12 border border-slate-200 shadow-sm">
        <div className="space-y-5">
          <span className="text-xs font-extrabold text-emerald-700 uppercase tracking-widest">Cerita Singkat Kami</span>
          <h2 className="text-2xl sm:text-3xl font-black text-slate-900 leading-snug">
            Berawal dari Kemudahan Belanja Dapur untuk Tetangga &amp; Warga Sekitar
          </h2>
          <p className="text-slate-600 text-sm leading-relaxed">
            Kami memahami betapa berharganya waktu untuk keluarga. Memilih sayuran dan bumbu masak yang bagus terkadang
            menyita waktu di pagi hari.
          </p>
          <p className="text-slate-600 text-sm leading-relaxed">
            Oleh karena itu, Cahaya Sayur AR berusaha memilihkan bahan pangan terbaik setiap pagi dari petani dan pasar
            lokal. Kami pilah kembali dengan bersih sebelum diantarkan langsung ke depan rumah Anda.
          </p>

          <div className="pt-2 space-y-3">
            <div className="flex items-start gap-3">
              <div className="p-1.5 bg-emerald-100 rounded-lg text-emerald-700 shrink-0 mt-0.5">
                <Check className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">Dipilih &amp; Sortir Saban Pagi</h3>
                <p className="text-xs text-slate-500 leading-normal">
                  Sayuran diperiksa secara manual agar yang terkirim tetap layak dan bagus untuk dimasak.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <div className="p-1.5 bg-emerald-100 rounded-lg text-emerald-700 shrink-0 mt-0.5">
                <Truck className="w-4 h-4" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-slate-900">Pengantaran Kurir Lokal</h4>
                <p className="text-xs text-slate-500 leading-normal">
                  Diantar langsung oleh tim kurir lokal kami khusus area Wangon dan sekitarnya.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <div className="p-1.5 bg-emerald-100 rounded-lg text-emerald-700 shrink-0 mt-0.5">
                <Smile className="w-4 h-4" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-slate-900">Pelayanan Ramah &amp; Terbuka</h4>
                <p className="text-xs text-slate-500 leading-normal">
                  Jika ada barang yang kurang pas, silakan info ke CS WhatsApp kami — kami siap bantu dengan baik.
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="relative aspect-4/3 rounded-2xl overflow-hidden shadow-lg border border-slate-100">
          <Image
            src="https://images.unsplash.com/photo-1595974482597-4b8da8879bc5?auto=format&fit=crop&w=800&q=80"
            alt="Sayuran segar Cahaya Sayur AR Wangon"
            fill
            sizes="(max-width: 1024px) 100vw, 500px"
            className="object-cover"
          />
          <div className="absolute bottom-4 left-4 right-4 bg-slate-950/85 backdrop-blur-md p-4 rounded-xl text-white text-xs space-y-1">
            <div className="flex items-center gap-1.5 font-bold text-emerald-400">
              <MapPin className="w-4 h-4 shrink-0" />
              <span>Lokasi Kami:</span>
            </div>
            <p className="text-slate-200">Kalipetung, Klapagading, Kec. Wangon, Kab. Banyumas</p>
          </div>
        </div>
      </div>

      {/* Simple Natural Value Box */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-slate-50 rounded-2xl p-6 border border-slate-200/80 space-y-2 text-center sm:text-left">
          <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto sm:mx-0 font-bold">
            <Heart className="w-5 h-5" />
          </div>
          <h3 className="font-bold text-slate-900 text-base">Jujur &amp; Apa Adanya</h3>
          <p className="text-xs text-slate-600 leading-relaxed">
            Menyajikan produk sesuai foto dan timbangan jujur tanpa mengurangi hak pembeli.
          </p>
        </div>

        <div className="bg-slate-50 rounded-2xl p-6 border border-slate-200/80 space-y-2 text-center sm:text-left">
          <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto sm:mx-0 font-bold">
            <Leaf className="w-5 h-5" />
          </div>
          <h3 className="font-bold text-slate-900 text-base">Pasokan Pilihan</h3>
          <p className="text-xs text-slate-600 leading-relaxed">
            Menyajikan bahan pangan dari penyuplai, pasar lokal, dan petani setempat.
          </p>
        </div>

        <div className="bg-slate-50 rounded-2xl p-6 border border-slate-200/80 space-y-2 text-center sm:text-left">
          <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto sm:mx-0 font-bold">
            <Truck className="w-5 h-5" />
          </div>
          <h3 className="font-bold text-slate-900 text-base">Praktis Sampai Rumah</h3>
          <p className="text-xs text-slate-600 leading-relaxed">
            Pesan via website atau WhatsApp, barang dikirim sesuai jadwal pengantaran harian.
          </p>
        </div>
      </div>

      {/* Partner Section */}
      <PartnerSection />

      {/* CTA section */}
      <div className="bg-emerald-900 text-white rounded-3xl p-8 sm:p-12 text-center space-y-6 max-w-4xl mx-auto shadow-xl">
        <h2 className="text-2xl sm:text-3xl font-black">Butuh Sayuran Segar untuk Masak Hari Ini?</h2>
        <p className="text-emerald-200 text-sm max-w-xl mx-auto leading-relaxed">
          Silakan lihat pilihan produk segar kami atau hubungi kami untuk bertanya stok harian.
        </p>
        <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-2">
          <Link href="/produk">
            <Button
              variant="primary"
              size="lg"
              className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold px-8"
            >
              <span>Lihat Produk Segar</span>
              <ArrowRight className="w-5 h-5" />
            </Button>
          </Link>
          <a href={storeWhatsappUrl()} target="_blank" rel="noopener noreferrer">
            <Button
              variant="outline"
              size="lg"
              className="!border-emerald-400 !text-emerald-100 hover:bg-emerald-800/60 px-8"
            >
              <span>Tanya via WhatsApp</span>
            </Button>
          </a>
        </div>
      </div>
    </div>
  );
}
