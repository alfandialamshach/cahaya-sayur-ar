import Link from 'next/link';
import Image from 'next/image';
import { CATEGORIES, ADVANTAGES } from '@/src/data/constants';
import { getProducts } from '@/src/services/productService';
import ProductGrid from '@/src/components/ProductGrid';
import CategoryCard from '@/src/components/CategoryCard';
import Button from '@/src/components/Button';
import { 
  Leaf, 
  ShoppingBag, 
  ArrowRight, 
  Sparkles, 
  ShieldCheck, 
  Truck, 
  Tag, 
  Headphones, 
  PackageCheck,
  PartyPopper
} from 'lucide-react';

import PromoSection from '@/src/components/PromoSection';
import PartnerSection from '@/src/components/PartnerSection';

export default async function HomePage() {
  const products = await getProducts();
  const featuredProducts = products.filter((p) => p.featured).slice(0, 4);
  const newProducts = products.filter((p) => p.isNew || p.id % 2 === 0).slice(0, 4);


  const getAdvIcon = (name: string) => {
    switch (name) {
      case 'ShieldCheck': return <ShieldCheck className="w-8 h-8 text-emerald-600" />;
      case 'Truck': return <Truck className="w-8 h-8 text-emerald-600" />;
      case 'Tag': return <Tag className="w-8 h-8 text-emerald-600" />;
      case 'Headphones': return <Headphones className="w-8 h-8 text-emerald-600" />;
      default: return <ShieldCheck className="w-8 h-8 text-emerald-600" />;
    }
  };

  return (
    <div className="space-y-16 pb-16">
      
      {/* 1. HERO SECTION */}
      <section className="relative overflow-hidden bg-gradient-to-b from-emerald-900 via-emerald-800 to-green-900 text-white pt-12 pb-20 lg:pt-20 lg:pb-28">
        {/* Decorative background shapes */}
        <div className="absolute top-0 left-1/4 w-96 h-96 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 right-10 w-80 h-80 bg-teal-400/10 rounded-full blur-3xl pointer-events-none" />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            
            {/* Left Content */}
            <div className="lg:col-span-7 space-y-6 text-center lg:text-left">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-700/80 border border-emerald-500/40 text-emerald-200 text-xs sm:text-sm font-semibold backdrop-blur-md">
                <Sparkles className="w-4 h-4 text-amber-300 animate-pulse" />
                <span>Sayur &amp; Bumbu Segar &bull; Dipilah Setiap Pagi</span>
              </div>

              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-black tracking-tight leading-tight sm:leading-tight">
                Sayuran Segar &amp; Pangan Harian <span className="text-emerald-400 underline decoration-emerald-500/50">Wangon</span>
              </h1>

              <p className="text-base sm:text-lg text-emerald-100/90 leading-relaxed max-w-2xl mx-auto lg:mx-0 font-normal">
                Belanja kebutuhan dapur dan sayuran segar area Wangon &amp; sekitarnya dengan mudah. Dipilah rapi dan diantar langsung ke depan pintu rumah Anda.
              </p>

              <div className="flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-4 pt-2">
                <Link href="/produk" className="w-full sm:w-auto">
                  <Button variant="primary" size="lg" fullWidth className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold shadow-lg shadow-emerald-500/30">
                    <ShoppingBag className="w-5 h-5" />
                    <span>Belanja Sekarang</span>
                  </Button>
                </Link>
                <Link href="/produk" className="w-full sm:w-auto">
                  <Button variant="outline" size="lg" fullWidth className="border-emerald-400 text-emerald-100 hover:bg-emerald-800/60">
                    <span>Lihat Katalog Produk</span>
                    <ArrowRight className="w-5 h-5" />
                  </Button>
                </Link>
              </div>

              {/* Trust Badges */}
              <div className="pt-6 border-t border-emerald-700/60 grid grid-cols-3 gap-4 text-center lg:text-left">
                <div>
                  <div className="font-extrabold text-lg sm:text-xl text-emerald-300">Setiap Pagi</div>
                  <div className="text-xs text-emerald-200/80">Sayur Dipilah Fresh</div>
                </div>
                <div>
                  <div className="font-extrabold text-lg sm:text-xl text-emerald-300">Area Wangon</div>
                  <div className="text-xs text-emerald-200/80">Diantar Sampai Rumah</div>
                </div>
                <div>
                  <div className="font-extrabold text-lg sm:text-xl text-emerald-300">Harga Pas</div>
                  <div className="text-xs text-emerald-200/80">Timbangan Jujur</div>
                </div>
              </div>
            </div>

            {/* Right Visual Graphics / Floating Cards */}
            <div className="lg:col-span-5 relative flex justify-center">
              <div className="relative w-full max-w-md aspect-square rounded-3xl overflow-hidden shadow-2xl border-4 border-white/20 bg-emerald-950/40">
                <Image
                  src="https://images.unsplash.com/photo-1540420773420-3366772f4999?auto=format&fit=crop&w=1000&q=80"
                  alt="Sayuran segar Cahaya Sayur AR"
                  fill
                  priority
                  sizes="(max-width: 1024px) 100vw, 500px"
                  className="object-cover"
                />
                
                {/* Floating Glassmorphic Badge 1 */}
                <div className="absolute top-4 left-4 bg-white/90 backdrop-blur-md p-3.5 rounded-2xl shadow-xl border border-white/40 flex items-center gap-3 animate-float">
                  <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center font-bold">
                    <Leaf className="w-6 h-6" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-slate-900">Bayam &amp; Kangkung</div>
                    <div className="text-[11px] text-emerald-700 font-semibold">Pilihan Segar</div>
                  </div>
                </div>

                {/* Floating Glassmorphic Badge 2 */}
                <div className="absolute bottom-4 right-4 bg-emerald-950/90 text-white backdrop-blur-md p-3.5 rounded-2xl shadow-2xl border border-emerald-700/50 flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-amber-500 text-slate-950 flex items-center justify-center font-bold">
                    <Sparkles className="w-5 h-5 fill-slate-950" />
                  </div>
                  <div>
                    <div className="text-xs font-bold">Disortir Bersih</div>
                    <div className="text-[11px] text-emerald-400 font-semibold">Siap Olah &amp; Masak</div>
                  </div>
                </div>
              </div>
            </div>

          </div>
        </div>
      </section>

      {/* 2. KATEGORI PRODUK */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row items-start sm:items-end justify-between mb-8 gap-4">
          <div>
            <div className="text-xs font-extrabold text-emerald-600 uppercase tracking-widest mb-1">
              Pilihan Pangan Harian
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
              Kategori Produk Segar
            </h2>
          </div>
          <Link href="/produk" className="text-sm font-bold text-emerald-700 hover:text-emerald-800 flex items-center gap-1">
            <span>Lihat Semua Kategori</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
          {CATEGORIES.map((category) => (
            <CategoryCard key={category.id} category={category} />
          ))}
        </div>
      </section>

      {/* VOUCHER PROMO SHOWCASE */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <PromoSection />
      </div>

      {/* 3. PRODUK UNGGULAN */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row items-start sm:items-end justify-between mb-8 gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 bg-emerald-50 px-3 py-1 rounded-full mb-2">
              <Sparkles className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
              <span>Favorit Pelanggan</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
              Produk Unggulan Hari Ini
            </h2>
          </div>
          <Link href="/produk" className="text-sm font-bold text-emerald-700 hover:text-emerald-800 flex items-center gap-1">
            <span>Lihat Semua Produk</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <ProductGrid products={featuredProducts} />
      </section>

      {/* 4. BANNER PROMOSI */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="relative rounded-3xl overflow-hidden bg-gradient-to-r from-emerald-800 via-teal-800 to-green-900 text-white p-8 sm:p-12 shadow-xl">
          <div className="relative z-10 max-w-xl space-y-4">
            <span className="bg-amber-400 text-slate-950 text-xs font-extrabold px-3 py-1 rounded-full uppercase tracking-wider">
              Hemat Praktis
            </span>
            <h2 className="text-3xl sm:text-4xl font-black leading-tight">
              Paket Hemat Masak Harian Lengkap Bumbu!
            </h2>
            <p className="text-emerald-100 text-sm sm:text-base leading-relaxed">
              Dapatkan racikan Paket Sayur Sop &amp; Sayur Asem lengkap segar dengan bumbu siap pakai. Hemat waktu belanja dan memasak untuk keluarga tercinta.
            </p>
            <div className="pt-2">
              <Link href="/kategori/paket-hemat">
                <Button variant="primary" size="lg" className="bg-white text-emerald-900 hover:bg-emerald-50 font-extrabold">
                  <PackageCheck className="w-5 h-5 text-emerald-700" />
                  <span>Lihat Paket Hemat</span>
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* BANNER PESANAN HAJATAN */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="relative rounded-3xl overflow-hidden bg-gradient-to-br from-amber-500 via-amber-600 to-emerald-800 text-slate-950 p-8 sm:p-12 shadow-xl border border-amber-400/50 flex flex-col md:flex-row items-center justify-between gap-8">
          <div className="space-y-4 max-w-xl">
            <div className="inline-flex items-center gap-2 bg-slate-950 text-amber-300 text-xs font-extrabold px-3.5 py-1.5 rounded-full uppercase tracking-wider">
              <PartyPopper className="w-4 h-4" />
              <span>Layanan Borongan &amp; Acara</span>
            </div>
            <h2 className="text-3xl sm:text-4xl font-black text-slate-950 leading-tight">
              Ada Acara Hajatan, Syukuran, atau Catering?
            </h2>
            <p className="text-slate-950/90 text-sm sm:text-base font-medium leading-relaxed">
              Kami siap memasok sayuran segar &amp; bumbu dapur porsi besar langsung dari petani &amp; penyuplai lokal. Bebas request jenis &amp; jumlah kiloan untuk kebutuhan acara Anda!
            </p>
            <div className="pt-2">
              <Link href="/pesanan-hajatan">
                <Button variant="primary" size="lg" className="bg-slate-950 hover:bg-slate-900 text-amber-300 font-extrabold shadow-lg">
                  <PartyPopper className="w-5 h-5 text-amber-400" />
                  <span>Request Pesanan Hajatan Sekarang &rarr;</span>
                </Button>
              </Link>
            </div>
          </div>
          <div className="w-full md:w-auto shrink-0 bg-slate-950/90 text-white p-6 rounded-2xl border border-amber-400/30 space-y-3 max-w-xs text-xs">
            <div className="font-extrabold text-amber-300 text-sm flex items-center gap-2">
              <Sparkles className="w-4 h-4" />
              <span>Keuntungan Pesan Borongan:</span>
            </div>
            <ul className="space-y-2 text-slate-200">
              <li>✓ Bebas pilih jenis sayur &amp; bumbu</li>
              <li>✓ Pengiriman subuh jam 05:00 WIB</li>
              <li>✓ Timbangan tepat &amp; dipilah harian</li>
              <li>✓ Layanan ramah &amp; komunikatif</li>
            </ul>
          </div>
        </div>
      </section>

      {/* 5. PRODUK TERBARU */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row items-start sm:items-end justify-between mb-8 gap-4">
          <div>
            <div className="text-xs font-extrabold text-emerald-600 uppercase tracking-widest mb-1">
              Stok Pilihan
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
              Produk Pilihan Terbaru
            </h2>
          </div>
          <Link href="/produk?sort=terbaru" className="text-sm font-bold text-emerald-700 hover:text-emerald-800 flex items-center gap-1">
            <span>Katalog Terbaru</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <ProductGrid products={newProducts} />
      </section>

      {/* 6. KEUNGGULAN CAHAYA SAYUR AR */}
      <section className="bg-emerald-900 text-white py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <span className="text-emerald-400 font-extrabold text-xs uppercase tracking-widest">
              Mengapa Memilih Kami
            </span>
            <h2 className="text-3xl font-black mt-1">
              Keunggulan Cahaya Sayur AR
            </h2>
            <p className="text-emerald-200 text-sm mt-2">
              Layanan belanja kebutuhan dapur yang ramah, praktis, dan transparan untuk warga Wangon &amp; sekitarnya.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
            {ADVANTAGES.map((adv, idx) => (
              <div
                key={idx}
                className="bg-emerald-950/60 border border-emerald-800/80 rounded-2xl p-6 flex flex-col items-center text-center space-y-3 hover:border-emerald-500/50 transition-colors"
              >
                <div className="w-16 h-16 rounded-2xl bg-emerald-800/80 flex items-center justify-center mb-1">
                  {getAdvIcon(adv.icon)}
                </div>
                <h3 className="font-bold text-lg text-white">{adv.title}</h3>
                <p className="text-xs text-emerald-200/80 leading-relaxed">
                  {adv.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 6.5. KEMITRAAN & KERJASAMA */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <PartnerSection />
      </section>

      {/* 7. CALL-TO-ACTION */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-gradient-to-tr from-emerald-100 via-green-50 to-teal-100 rounded-3xl p-8 sm:p-12 text-center max-w-4xl mx-auto border border-emerald-200/80 shadow-md">
          <div className="w-14 h-14 bg-emerald-600 text-white rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-md">
            <Leaf className="w-7 h-7" />
          </div>
          <h2 className="text-2xl sm:text-3xl font-black text-slate-900 mb-3">
            Siap Menghidangkan Sayuran Segar Hari Ini?
          </h2>
          <p className="text-slate-600 text-sm sm:text-base max-w-xl mx-auto mb-6 leading-relaxed">
            Pesan sekarang juga untuk mendapatkan sayuran dan bumbu harian pilihan yang diantar langsung ke rumah Anda.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link href="/produk">
              <Button variant="primary" size="lg" className="px-8 font-extrabold">
                <ShoppingBag className="w-5 h-5" />
                <span>Mulai Belanja Sekarang</span>
              </Button>
            </Link>
            <a href="https://wa.me/6281329990699" target="_blank" rel="noopener noreferrer">
              <Button variant="outline" size="lg" className="px-8 font-bold">
                <span>Tanya CS (WhatsApp)</span>
              </Button>
            </a>
          </div>
        </div>
      </section>

    </div>
  );
}
