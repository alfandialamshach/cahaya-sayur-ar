'use client';

import { useState, useMemo, useEffect, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { useCategoryStore } from '@/src/store/categoryStore';
import { fetchProductsFromBackend } from '@/src/services/api';
import { Product, CategorySlug, SortOption } from '@/src/types/product';
import { useFavoriteStore } from '@/src/store/favoritesStore';
import ProductGrid from '@/src/components/ProductGrid';
import SearchBar from '@/src/components/SearchBar';
import { ArrowUpDown, Heart } from 'lucide-react';

function ProductCatalogContent() {
  const searchParams = useSearchParams();
  const [productsList, setProductsList] = useState<Product[]>([]);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    fetchProductsFromBackend()
      .then(setProductsList)
      .catch(() => setLoadError(true));
  }, []);

  const categories = useCategoryStore((state) => state.categories);

  const initialSearch = searchParams.get('search') || '';
  const initialCat = (searchParams.get('category') as CategorySlug) || 'semua';
  const showFavoriteOnly = searchParams.get('favorite') === 'true';

  const [searchQuery, setSearchQuery] = useState(initialSearch);
  const [selectedCategory, setSelectedCategory] = useState<CategorySlug | 'semua'>(initialCat);
  const [sortBy, setSortBy] = useState<SortOption>('rekomendasi');
  const [favOnly, setFavOnly] = useState(showFavoriteOnly);

  const favorites = useFavoriteStore((state) => state.favorites);

  const filteredProducts = useMemo(() => {
    let result = [...productsList];

    // Filter by Favorite
    if (favOnly) {
      const favIds = favorites.map((f) => f.id);
      result = result.filter((p) => favIds.includes(p.id));
    }

    // Filter by Category
    if (selectedCategory !== 'semua') {
      result = result.filter((p) => p.category === selectedCategory);
    }

    // Filter by Search Query
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      result = result.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          p.categoryName.toLowerCase().includes(q)
      );
    }

    // Sorting
    switch (sortBy) {
      case 'harga-terendah':
        result.sort((a, b) => a.price - b.price);
        break;
      case 'harga-tertinggi':
        result.sort((a, b) => b.price - a.price);
        break;
      case 'terbaru':
        result.sort((a, b) => (b.isNew ? 1 : 0) - (a.isNew ? 1 : 0));
        break;
      case 'rekomendasi':
      default:
        result.sort((a, b) => (b.featured ? 1 : 0) - (a.featured ? 1 : 0));
        break;
    }

    return result;
  }, [searchQuery, selectedCategory, sortBy, favOnly, favorites, productsList]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      
      {/* Header Title */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <h1 className="text-3xl font-black text-slate-900 tracking-tight">
            Katalog Produk Sayur &amp; Pangan
          </h1>
          <p className="text-slate-500 text-sm mt-1">
            Pilihan lengkap sayuran hidroponik, bumbu segar, dan kebutuhan harian.
          </p>
        </div>

        {/* Favorite filter toggle */}
        <button
          onClick={() => setFavOnly(!favOnly)}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-bold text-xs sm:text-sm border transition-all cursor-pointer ${
            favOnly
              ? 'bg-rose-50 border-rose-300 text-rose-600 shadow-sm'
              : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
          }`}
        >
          <Heart className={`w-4 h-4 ${favOnly ? 'fill-rose-600' : ''}`} />
          <span>{favOnly ? 'Menampilkan Produk Favorit' : 'Lihat Produk Favorit Saya'}</span>
        </button>
      </div>

      {/* Search & Filter Bar */}
      <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm space-y-4">
        
        <SearchBar
          value={searchQuery}
          onChange={setSearchQuery}
          placeholder="Cari berdasarkan nama produk, contoh: Bayam, Wortel, Tomat..."
        />

        {/* Category Pills & Sort Select */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pt-2">
          
          {/* Category Tabs */}
          <div className="flex items-center gap-2 overflow-x-auto pb-2 lg:pb-0 no-scrollbar">
            <button
              onClick={() => setSelectedCategory('semua')}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                selectedCategory === 'semua'
                  ? 'bg-emerald-700 text-white shadow-md shadow-emerald-600/20'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              Semua Produk ({productsList.length})
            </button>
            {categories.map((cat) => {
              const isSelected = selectedCategory === cat.slug;
              return (
                <button
                  key={cat.id}
                  onClick={() => setSelectedCategory(cat.slug)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-emerald-700 text-white shadow-md shadow-emerald-600/20'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  {cat.name}
                </button>
              );
            })}
          </div>

          {/* Sort Dropdown */}
          <div className="flex items-center gap-2 shrink-0 self-end lg:self-auto">
            <ArrowUpDown className="w-4 h-4 text-slate-500" />
            <span className="text-xs font-semibold text-slate-500">Urutkan:</span>
            <select
              aria-label="Urutkan produk"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              className="bg-slate-100 border border-slate-200 text-slate-800 text-xs font-bold rounded-xl px-3 py-2 focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
            >
              <option value="rekomendasi">Rekomendasi Utama</option>
              <option value="harga-terendah">Harga: Terendah ke Tertinggi</option>
              <option value="harga-tertinggi">Harga: Tertinggi ke Terendah</option>
              <option value="terbaru">Terbaru &amp; Baru Dipanen</option>
            </select>
          </div>

        </div>

      </div>

      {/* Result Count Info */}
      <div className="flex items-center justify-between text-xs text-slate-500 px-1 font-medium">
        <span>Menampilkan <strong>{filteredProducts.length}</strong> produk</span>
        {(searchQuery || selectedCategory !== 'semua' || favOnly) && (
          <button
            onClick={() => {
              setSearchQuery('');
              setSelectedCategory('semua');
              setFavOnly(false);
            }}
            className="text-emerald-700 font-bold hover:underline cursor-pointer"
          >
            Reset Filter
          </button>
        )}
      </div>

      {/* Product Grid */}
      <ProductGrid
        products={filteredProducts}
        emptyMessage={
          loadError
            ? 'Produk belum dapat dimuat dari server. Silakan muat ulang halaman beberapa saat lagi.'
            : favOnly
            ? 'Belum ada produk favorit. Klik ikon hati pada produk untuk meyakinkan produk kesukaan Anda!'
            : 'Tidak ada produk yang sesuai dengan kriteria pencarian atau filter Anda.'
        }
      />

    </div>
  );
}

export default function ProductCatalogPage() {
  return (
    <Suspense fallback={<div className="max-w-7xl mx-auto px-4 py-16 text-center text-slate-500 font-semibold">Memuat Katalog Produk...</div>}>
      <ProductCatalogContent />
    </Suspense>
  );
}
