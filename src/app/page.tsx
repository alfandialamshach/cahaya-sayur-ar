import Link from 'next/link';
import Image from 'next/image';
import { getProducts, getCategories } from '@/src/services/productService';
import ProductGrid from '@/src/components/ProductGrid';
import CategoryCard from '@/src/components/CategoryCard';
import Button from '@/src/components/Button';
import { ShoppingBag, ArrowRight } from 'lucide-react';

import PromoSection from '@/src/components/PromoSection';
import PartnerSection from '@/src/components/PartnerSection';
import { storeWhatsappUrl } from '@/src/utils/contact';

export default async function HomePage() {
  const [products, categories] = await Promise.all([getProducts(), getCategories()]);
  const featuredProducts = products.filter((p) => p.featured).slice(0, 4);
  const newProducts = products.filter((p) => p.isNew).slice(0, 4);

  return (
    <div className="space-y-16 pb-16">
      {/* 1. HERO SECTION */}
      <section className="relative overflow-hidden bg-emerald-900 text-white pt-12 pb-20 lg:pt-20 lg:pb-28">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            {/* Left Content */}
            <div className="lg:col-span-7 space-y-6 text-center lg:text-left">
              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight leading-tight sm:leading-tight">
                Sayur dan bumbu dapur, diantar di Wangon
              </h1>

              <p className="text-base sm:text-lg text-emerald-100/90 leading-relaxed max-w-2xl mx-auto lg:mx-0 font-normal">
                Dipilah setiap pagi, lalu diantar ke rumah Anda di Wangon dan sekitarnya.
              </p>

              <div className="flex flex-col sm:flex-row items-center justify-center lg:justify-start gap-4 pt-2">
                <Link href="/produk" className="w-full sm:w-auto">
                  <Button variant="light" size="lg" fullWidth>
                    <ShoppingBag className="w-5 h-5" />
                    <span>Belanja Sekarang</span>
                  </Button>
                </Link>
                <a href={storeWhatsappUrl()} target="_blank" rel="noopener noreferrer" className="w-full sm:w-auto">
                  <Button
                    variant="outline"
                    size="lg"
                    fullWidth
                    className="!border-emerald-400 !text-emerald-100 hover:bg-emerald-800/60"
                  >
                    <span>Tanya via WhatsApp</span>
                  </Button>
                </a>
              </div>

              {/* Trust Badges */}
              <div className="pt-6 border-t border-emerald-700/60 grid grid-cols-3 gap-4 text-center lg:text-left">
                <div>
                  <div className="font-bold text-lg sm:text-xl text-emerald-300">Setiap Pagi</div>
                  <div className="text-xs text-emerald-200/80">Sayur Dipilah Fresh</div>
                </div>
                <div>
                  <div className="font-bold text-lg sm:text-xl text-emerald-300">Area Wangon</div>
                  <div className="text-xs text-emerald-200/80">Diantar Sampai Rumah</div>
                </div>
                <div>
                  <div className="font-bold text-lg sm:text-xl text-emerald-300">Harga Pas</div>
                  <div className="text-xs text-emerald-200/80">Timbangan Jujur</div>
                </div>
              </div>
            </div>

            {/* Right Visual Graphics / Floating Cards */}
            <div className="lg:col-span-5 relative flex justify-center">
              <div className="relative w-full max-w-md aspect-square rounded-2xl overflow-hidden bg-emerald-950/40">
                <Image
                  src="https://images.unsplash.com/photo-1540420773420-3366772f4999?auto=format&fit=crop&w=1000&q=80"
                  alt="Sayuran segar Cahaya Sayur AR"
                  fill
                  priority
                  sizes="(max-width: 1024px) 100vw, 500px"
                  className="object-cover"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. KATEGORI PRODUK */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row items-start sm:items-end justify-between mb-8 gap-4">
          <div>
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900">Kategori</h2>
          </div>
          <Link
            href="/produk"
            className="text-sm font-bold text-emerald-700 hover:text-emerald-800 flex items-center gap-1"
          >
            <span>Lihat semua</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {categories.map((category) => (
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
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900">Produk unggulan</h2>
          </div>
          <Link
            href="/produk"
            className="text-sm font-bold text-emerald-700 hover:text-emerald-800 flex items-center gap-1"
          >
            <span>Lihat semua</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <ProductGrid products={featuredProducts} />
      </section>

      {/* BANNER PESANAN HAJATAN */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="rounded-2xl bg-amber-50 border border-amber-200 p-6 sm:p-10 space-y-4">
          <h2 className="text-2xl sm:text-3xl font-bold text-slate-900">Pesanan hajatan, syukuran, dan katering</h2>
          <p className="text-slate-700 text-sm sm:text-base leading-relaxed max-w-2xl">
            Sayur dan bumbu dalam jumlah besar, jenis dan kiloannya bebas Anda tentukan. Pengantaran subuh jam 05:00
            WIB.
          </p>
          <Link href="/pesanan-hajatan" className="inline-block">
            <Button variant="primary" size="lg">
              <span>Buat pesanan hajatan</span>
              <ArrowRight className="w-5 h-5" />
            </Button>
          </Link>
        </div>
      </section>

      {/* 5. PRODUK TERBARU */}
      {newProducts.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row items-start sm:items-end justify-between mb-8 gap-4">
            <div>
              <h2 className="text-2xl sm:text-3xl font-bold text-slate-900">Produk terbaru</h2>
            </div>
            <Link
              href="/produk?sort=terbaru"
              className="text-sm font-bold text-emerald-700 hover:text-emerald-800 flex items-center gap-1"
            >
              <span>Lihat semua</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <ProductGrid products={newProducts} />
        </section>
      )}

      {/* 6.5. KEMITRAAN & KERJASAMA */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <PartnerSection />
      </section>
    </div>
  );
}
