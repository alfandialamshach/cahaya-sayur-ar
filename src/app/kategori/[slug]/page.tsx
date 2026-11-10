import { notFound } from 'next/navigation';
import Link from 'next/link';
import { CATEGORIES } from '@/src/data/constants';
import { getProducts } from '@/src/services/productService';
import ProductGrid from '@/src/components/ProductGrid';
import { Metadata } from 'next';
import { Leaf, Apple, Sparkles, ShoppingBag, PackageCheck, ArrowLeft } from 'lucide-react';

interface CategoryPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: CategoryPageProps): Promise<Metadata> {
  const { slug } = await params;
  const category = CATEGORIES.find((c) => c.slug === slug);

  if (!category) {
    return {
      title: 'Kategori Tidak Ditemukan — Cahaya Sayur AR',
    };
  }

  return {
    title: `${category.name} — Cahaya Sayur AR`,
    description: category.description,
  };
}

export default async function CategoryPage({ params }: CategoryPageProps) {
  const { slug } = await params;
  const currentCategory = CATEGORIES.find((c) => c.slug === slug);

  if (!currentCategory) {
    notFound();
  }

  const allProducts = await getProducts();
  const filteredProducts = allProducts.filter((p) => p.category === slug);


  const getCategoryIcon = (iconName: string) => {
    switch (iconName) {
      case 'Leaf': return <Leaf className="w-8 h-8" />;
      case 'Apple': return <Apple className="w-8 h-8" />;
      case 'Sparkles': return <Sparkles className="w-8 h-8" />;
      case 'ShoppingBag': return <ShoppingBag className="w-8 h-8" />;
      case 'PackageCheck': return <PackageCheck className="w-8 h-8" />;
      default: return <Leaf className="w-8 h-8" />;
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      
      {/* Back button */}
      <div>
        <Link
          href="/produk"
          className="inline-flex items-center gap-2 text-xs font-bold text-slate-600 hover:text-emerald-700 bg-white border border-slate-200 px-3.5 py-2 rounded-xl shadow-sm transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Kembali ke Semua Produk</span>
        </Link>
      </div>

      {/* Category Header Hero Card */}
      <div className={`rounded-3xl bg-gradient-to-br ${currentCategory.gradient} text-white p-8 sm:p-10 shadow-lg relative overflow-hidden`}>
        <div className="relative z-10 max-w-2xl space-y-3">
          <div className="w-14 h-14 rounded-2xl bg-white/20 backdrop-blur-md flex items-center justify-center text-white mb-2 shadow-inner">
            {getCategoryIcon(currentCategory.iconName)}
          </div>
          <h1 className="text-3xl sm:text-4xl font-black tracking-tight">
            Kategori: {currentCategory.name}
          </h1>
          <p className="text-white/90 text-sm sm:text-base leading-relaxed">
            {currentCategory.description}
          </p>
          <div className="pt-2 inline-block">
            <span className="bg-white/20 backdrop-blur-md text-white text-xs font-bold px-3 py-1.5 rounded-full border border-white/30">
              {filteredProducts.length} Produk Tersedia
            </span>
          </div>
        </div>
      </div>

      {/* Category Switcher Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-2 no-scrollbar border-b border-slate-200">
        {CATEGORIES.map((cat) => {
          const isActive = cat.slug === slug;
          return (
            <Link
              key={cat.id}
              href={`/kategori/${cat.slug}`}
              className={`px-4 py-2.5 rounded-xl text-xs font-bold whitespace-nowrap transition-colors ${
                isActive
                  ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/20'
                  : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              {cat.name}
            </Link>
          );
        })}
      </div>

      {/* Product Grid */}
      <ProductGrid
        products={filteredProducts}
        emptyMessage={`Belum ada produk dalam kategori ${currentCategory.name}.`}
      />

    </div>
  );
}
