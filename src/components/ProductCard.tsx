'use client';

import { useState } from 'react';
import Link from 'next/link';
import SafeImage from '@/src/components/SafeImage';
import { Product, ProductVariant } from '@/src/types/product';
import { useCartStore } from '@/src/store/cartStore';
import { useFavoriteStore } from '@/src/store/favoritesStore';
import { useToastStore } from '@/src/store/toastStore';
import { ShoppingBag, Heart, Star, Check, Sparkles } from 'lucide-react';
import { formatRupiah } from '@/src/utils/format';

interface ProductCardProps {
  product: Product;
}

export default function ProductCard({ product }: ProductCardProps) {
  const [imgError, setImgError] = useState(false);
  const [added, setAdded] = useState(false);
  const [selectedVariant, setSelectedVariant] = useState<ProductVariant | undefined>(
    product.variants && product.variants.length > 0 ? product.variants[0] : undefined
  );

  const addItem = useCartStore((state) => state.addItem);
  const { toggleFavorite, isFavorite } = useFavoriteStore();
  const showToast = useToastStore((state) => state.showToast);

  const fav = isFavorite(product.id);

  const currentPrice = selectedVariant ? selectedVariant.price : product.price;
  const currentOriginalPrice = selectedVariant ? selectedVariant.originalPrice : product.originalPrice;
  const currentUnit = selectedVariant ? selectedVariant.name : product.unit;

  const handleAddToCart = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    addItem(product, 1, selectedVariant);
    setAdded(true);
    showToast(
      `"${product.name}${selectedVariant ? ` (${selectedVariant.name})` : ''}" telah ditambahkan ke keranjang!`,
      'success'
    );
    setTimeout(() => setAdded(false), 1500);
  };

  const handleToggleFavorite = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    toggleFavorite(product);
    if (!fav) {
      showToast(`Ditambahkan ke favorit`, 'info');
    } else {
      showToast(`Dihapus dari favorit`, 'info');
    }
  };

  const discountPercent = currentOriginalPrice
    ? Math.round(((currentOriginalPrice - currentPrice) / currentOriginalPrice) * 100)
    : 0;

  return (
    <div className="group bg-white rounded-2xl border border-slate-100 shadow-sm hover:shadow-xl hover:border-emerald-200 transition-all duration-300 flex flex-col h-full overflow-hidden relative">
      
      {/* Top Image Container */}
      <Link href={`/produk/${product.slug}`} className="relative aspect-4/3 w-full bg-emerald-50/50 overflow-hidden block">
        {imgError ? (
          <div className="w-full h-full flex flex-col items-center justify-center p-4 bg-emerald-100/60 text-emerald-800 text-center">
            <Sparkles className="w-8 h-8 text-emerald-700 mb-1" />
            <span className="font-bold text-xs">{product.name}</span>
          </div>
        ) : (
          <SafeImage
            src={product.image}
            alt={product.name}
            fill
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
            className="object-cover group-hover:scale-108 transition-transform duration-500 ease-out"
            onError={() => setImgError(true)}
          />
        )}

        {/* Badges */}
        <div className="absolute top-2 left-2 sm:top-2.5 sm:left-2.5 flex flex-col gap-1.5 z-10">
          {product.stock <= 0 && (
            <span className="bg-slate-900/90 text-rose-300 border border-rose-500/40 text-[11px] font-black px-2 py-0.5 rounded-md shadow-sm">
              Stok Habis
            </span>
          )}
          {product.stock > 0 && discountPercent > 0 && (
            <span className="bg-rose-600 text-white text-[11px] font-extrabold px-2 py-0.5 rounded-md shadow-sm">
              -{discountPercent}%
            </span>
          )}
          {product.stock > 0 && product.isNew && (
            <span className="bg-emerald-700 text-white text-[11px] font-extrabold px-2 py-0.5 rounded-md shadow-sm">
              Baru
            </span>
          )}
        </div>

        {/* Favorite Toggle Button */}
        <button
          onClick={handleToggleFavorite}
          className={`absolute top-2 right-2 sm:top-2.5 sm:right-2.5 p-2 rounded-full backdrop-blur-md transition-all duration-200 z-10 focus:outline-none ${
            fav
              ? 'bg-rose-600 text-white shadow-md shadow-rose-500/30'
              : 'bg-white/80 text-slate-600 hover:text-rose-500 hover:bg-white'
          }`}
          aria-label="Tambah ke Favorit"
        >
          <Heart className={`w-4 h-4 ${fav ? 'fill-white' : ''}`} />
        </button>
      </Link>

      {/* Card Content */}
      <div className="p-3 sm:p-4 flex-1 flex flex-col justify-between">
        <div>
          {/* Category & Unit info */}
          <div className="flex items-center justify-between gap-2 text-xs text-slate-500 mb-1.5">
            <span className="font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md truncate">
              {product.categoryName}
            </span>
            <span className="font-medium text-[11px] shrink-0">{currentUnit}</span>
          </div>

          {/* Title */}
          <Link href={`/produk/${product.slug}`} className="block py-1.5 -my-1.5 group-hover:text-emerald-700 transition-colors">
            <h3 className="font-bold text-slate-900 text-sm sm:text-base line-clamp-2 leading-snug">
              {product.name}
            </h3>
          </Link>

          {/* Variant options if available */}
          {product.variants && product.variants.length > 0 && (
            <div className="mt-2.5 flex flex-wrap gap-1">
              {product.variants.map((v) => {
                const isSel = selectedVariant?.id === v.id;
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      setSelectedVariant(v);
                    }}
                    className={`px-2 py-0.5 text-[11px] font-bold rounded-lg border transition-all cursor-pointer ${
                      isSel
                        ? 'bg-emerald-700 text-white border-emerald-600 shadow-xs'
                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:border-emerald-300'
                    }`}
                  >
                    {v.name}
                  </button>
                );
              })}
            </div>
          )}

          {/* Quality & Freshness Indicator */}
          <div className="flex items-center gap-1.5 mt-2 text-xs text-slate-600">
            {product.reviewsCount > 0 && (
              <>
                <div className="flex items-center text-amber-400">
                  <Star className="w-3.5 h-3.5 fill-amber-400" />
                </div>
                <span className="font-bold text-slate-800">{product.rating}</span>
              </>
            )}
            <span className="hidden min-[400px]:inline text-[11px] text-emerald-700 font-semibold bg-emerald-50 px-1.5 py-0.5 rounded">
              Segar Terjamin
            </span>
          </div>
        </div>

        {/* Price & Action Button Footer */}
        <div className="mt-3 sm:mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
          <div>
            <div className="hidden sm:block text-xs text-slate-500 font-medium">Harga</div>
            <div className="flex items-baseline gap-1.5 flex-wrap">
              <span className="font-extrabold text-slate-900 text-sm sm:text-lg">
                {formatRupiah(currentPrice)}
              </span>
              {currentOriginalPrice && (
                <span className="text-xs text-slate-500 line-through">
                  {formatRupiah(currentOriginalPrice)}
                </span>
              )}
            </div>
          </div>

          {/* Add to Cart Button */}
          <button
            onClick={handleAddToCart}
            disabled={added || product.stock <= 0}
            className={`p-2 sm:p-2.5 rounded-xl font-semibold transition-all duration-200 flex items-center justify-center shrink-0 focus:outline-none focus:ring-2 focus:ring-emerald-500 ${
              product.stock <= 0
                ? 'bg-slate-200 text-slate-500 cursor-not-allowed border border-slate-300'
                : added
                ? 'bg-emerald-700 text-white shadow-md shadow-emerald-700/20 cursor-pointer'
                : 'bg-emerald-700 hover:bg-emerald-800 text-white shadow-md shadow-emerald-600/20 hover:shadow-lg cursor-pointer'
            }`}
            aria-label={product.stock <= 0 ? `${product.name} stok habis` : `Tambah ${product.name} ke keranjang`}
            title={product.stock <= 0 ? 'Stok Habis' : 'Tambah ke keranjang'}
          >
            {added ? (
              <Check className="w-5 h-5 animate-bounce" />
            ) : product.stock <= 0 ? (
              <span className="text-[10px] font-extrabold uppercase px-1">Habis</span>
            ) : (
              <ShoppingBag className="w-5 h-5" />
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
