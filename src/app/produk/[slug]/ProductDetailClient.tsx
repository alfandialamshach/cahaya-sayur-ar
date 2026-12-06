'use client';

import { useState } from 'react';
import Link from 'next/link';
import SafeImage from '@/src/components/SafeImage';
import { useRouter } from 'next/navigation';
import { Product, ProductVariant } from '@/src/types/product';
import { useCartStore } from '@/src/store/cartStore';
import { useFavoriteStore } from '@/src/store/favoritesStore';
import { useToastStore } from '@/src/store/toastStore';
import QuantitySelector from '@/src/components/QuantitySelector';
import ProductGrid from '@/src/components/ProductGrid';
import Button from '@/src/components/Button';
import { ShoppingBag, Heart, Star, ShieldCheck, Truck, ArrowLeft, MapPin, CheckCircle2, Sparkles } from 'lucide-react';
import { formatRupiah } from '@/src/utils/format';
import { availableStock, defaultVariant } from '@/src/utils/stock';
import StockAlertForm from './StockAlertForm';

interface ProductDetailClientProps {
  product: Product;
  relatedProducts: Product[];
}

export default function ProductDetailClient({ product, relatedProducts }: ProductDetailClientProps) {
  const router = useRouter();
  const [quantity, setQuantity] = useState(1);
  const [imgError, setImgError] = useState(false);
  const [selectedVariant, setSelectedVariant] = useState<ProductVariant | undefined>(defaultVariant(product));

  const addItem = useCartStore((state) => state.addItem);
  const { toggleFavorite, isFavorite } = useFavoriteStore();
  const showToast = useToastStore((state) => state.showToast);

  const fav = isFavorite(product.id);

  const currentPrice = selectedVariant ? selectedVariant.price : product.price;
  const currentOriginalPrice = selectedVariant ? selectedVariant.originalPrice : product.originalPrice;
  const currentUnit = selectedVariant ? selectedVariant.name : product.unit;
  const stock = availableStock(product, selectedVariant);
  const otherVariantInStock = (product.variants ?? []).some((v) => v.id !== selectedVariant?.id && (v.stock ?? 0) > 0);

  const handleAddToCart = () => {
    addItem(product, quantity, selectedVariant);
    showToast(
      `${quantity}x "${product.name}${selectedVariant ? ` (${selectedVariant.name})` : ''}" telah ditambahkan ke keranjang!`,
      'success',
    );
  };

  const handleBuyNow = () => {
    addItem(product, quantity, selectedVariant);
    showToast(`Mengarahkan langsung ke halaman Checkout...`, 'info');
    router.push('/checkout');
  };

  const handleFavoriteToggle = () => {
    toggleFavorite(product);
    showToast(!fav ? `"${product.name}" ditambahkan ke favorit.` : `"${product.name}" dihapus dari favorit.`, 'info');
  };

  const discountPercent = currentOriginalPrice
    ? Math.round(((currentOriginalPrice - currentPrice) / currentOriginalPrice) * 100)
    : 0;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-12">
      {/* Back Button */}
      <div>
        <Link
          href="/produk"
          className="inline-flex items-center gap-2 text-xs font-bold text-slate-600 hover:text-emerald-700 bg-white border border-slate-200 px-3.5 py-2 rounded-xl shadow-sm transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Kembali ke Katalog Produk</span>
        </Link>
      </div>

      {/* Main Product Info Section */}
      <div className="bg-white rounded-3xl p-6 sm:p-8 lg:p-10 border border-slate-200 shadow-sm grid grid-cols-1 lg:grid-cols-12 gap-10">
        {/* Left Column: Image Gallery */}
        <div className="lg:col-span-6 space-y-4">
          <div className="relative aspect-4/3 sm:aspect-square w-full rounded-2xl bg-emerald-50 overflow-hidden border border-slate-100 shadow-inner">
            {imgError ? (
              <div className="w-full h-full flex flex-col items-center justify-center p-6 text-emerald-800 text-center">
                <Sparkles className="w-12 h-12 text-emerald-700 mb-2" />
                <span className="font-extrabold text-lg">{product.name}</span>
              </div>
            ) : (
              <SafeImage
                src={product.image}
                alt={product.name}
                fill
                priority
                sizes="(max-width: 1024px) 100vw, 600px"
                className="object-cover"
                onError={() => setImgError(true)}
              />
            )}

            {/* Badges */}
            <div className="absolute top-4 left-4 flex flex-col gap-2 z-10">
              {discountPercent > 0 && (
                <span className="bg-rose-600 text-white font-black text-xs px-3 py-1 rounded-lg shadow-md">
                  DISKON {discountPercent}%
                </span>
              )}
              {product.isNew && (
                <span className="bg-emerald-700 text-white font-black text-xs px-3 py-1 rounded-lg shadow-md">
                  PANEN BARU
                </span>
              )}
            </div>

            {/* Favorite Button */}
            <button
              onClick={handleFavoriteToggle}
              className={`absolute top-4 right-4 p-3 rounded-full backdrop-blur-md transition-all shadow-md z-10 cursor-pointer ${
                fav ? 'bg-rose-600 text-white' : 'bg-white/90 text-slate-700 hover:text-rose-500'
              }`}
              aria-label="Toggle Favorit"
            >
              <Heart className={`w-5 h-5 ${fav ? 'fill-white' : ''}`} />
            </button>
          </div>
        </div>

        {/* Right Column: Details & Purchasing Controls */}
        <div className="lg:col-span-6 flex flex-col justify-between space-y-6">
          <div className="space-y-4">
            {/* Category & Origin */}
            <div className="flex items-center gap-3 text-xs font-bold">
              <span className="bg-emerald-100 text-emerald-800 px-3 py-1 rounded-lg">{product.categoryName}</span>
              {product.origin && (
                <span className="flex items-center gap-1 text-slate-500">
                  <MapPin className="w-3.5 h-3.5 text-emerald-700" />
                  <span>Asal: {product.origin}</span>
                </span>
              )}
            </div>

            {/* Title */}
            <h1 className="text-3xl sm:text-4xl font-black text-slate-900 leading-tight">{product.name}</h1>

            {/* Rating & Stock */}
            <div className="flex items-center gap-4 text-xs text-slate-600 border-b border-slate-100 pb-4">
              <div className="flex items-center gap-1.5">
                {product.reviewsCount > 0 && (
                  <>
                    <Star className="w-4 h-4 text-amber-400 fill-amber-400" />
                    <span className="font-extrabold text-sm">{product.rating}</span>
                  </>
                )}
              </div>
              <div className="h-4 w-px bg-slate-200" />
              {stock <= 0 ? (
                <div className="flex items-center gap-1 text-rose-600 font-extrabold bg-rose-50 px-2.5 py-1 rounded-lg border border-rose-200">
                  <span>Stok habis / belum dipanen</span>
                </div>
              ) : (
                <div className="flex items-center gap-1 text-emerald-700 font-bold">
                  <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                  <span>
                    Stok Tersedia ({stock} {currentUnit})
                  </span>
                </div>
              )}
            </div>

            {/* Variant options if available */}
            {product.variants && product.variants.length > 0 && (
              <div className="space-y-2 py-1">
                <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider">
                  Pilih Ukuran / Varian Berat:
                </label>
                <div className="flex flex-wrap gap-2">
                  {product.variants.map((v) => {
                    const isSelected = selectedVariant?.id === v.id;
                    return (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => {
                          setSelectedVariant(v);
                          setQuantity(1);
                        }}
                        className={`px-4 py-2.5 rounded-xl text-xs font-extrabold border transition-all flex items-center gap-2 cursor-pointer ${
                          isSelected
                            ? 'bg-emerald-700 text-white border-emerald-600 shadow-md shadow-emerald-600/20 ring-2 ring-emerald-600/30'
                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-emerald-300 hover:bg-emerald-50/50'
                        }`}
                      >
                        <span>{v.name}</span>
                        <span
                          className={`text-[11px] font-bold ${isSelected ? 'text-emerald-100' : 'text-emerald-700'}`}
                        >
                          ({formatRupiah(v.price)})
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Price Box */}
            <div className="bg-emerald-50/70 rounded-2xl p-4 border border-emerald-100/80 flex items-baseline gap-3">
              <span className="text-3xl font-black text-emerald-800">{formatRupiah(currentPrice)}</span>
              {currentOriginalPrice && (
                <span className="text-base text-slate-500 line-through font-medium">
                  {formatRupiah(currentOriginalPrice)}
                </span>
              )}
              <span className="text-xs text-emerald-700 font-semibold ml-auto">/ {currentUnit}</span>
            </div>

            {/* Description */}
            <div className="space-y-2">
              <h2 className="font-bold text-slate-900 text-sm">Deskripsi Produk:</h2>
              <p className="text-slate-600 text-sm leading-relaxed">{product.description}</p>
            </div>

            {/* Nutrition Highlights */}
            {product.nutrition && (
              <div className="bg-slate-50 rounded-2xl p-4 border border-slate-100 grid grid-cols-3 gap-2 text-center text-xs">
                <div>
                  <div className="text-slate-500 font-medium">Kalori</div>
                  <div className="font-extrabold text-slate-800 mt-0.5">{product.nutrition.calories}</div>
                </div>
                <div className="border-x border-slate-200 px-2">
                  <div className="text-slate-500 font-medium">Nutrisi Utama</div>
                  <div className="font-extrabold text-emerald-700 mt-0.5">{product.nutrition.vitamin}</div>
                </div>
                <div>
                  <div className="text-slate-500 font-medium">Ketahanan</div>
                  <div className="font-extrabold text-slate-800 mt-0.5">{product.nutrition.shelfLife}</div>
                </div>
              </div>
            )}
          </div>

          {/* Quantity Selector & Action CTAs */}
          <div className="space-y-4 pt-4 border-t border-slate-100">
            {stock <= 0 ? (
              <div className="bg-rose-50 border border-rose-200 text-rose-800 rounded-2xl p-4 text-center space-y-1">
                <div className="font-extrabold text-sm">
                  {otherVariantInStock ? 'Varian Ini Sedang Habis' : 'Produk Ini Sedang Habis'}
                </div>
                <div className="text-xs text-rose-600">
                  {otherVariantInStock
                    ? 'Pilih ukuran lain di atas.'
                    : 'Silakan hubungi WhatsApp CS atau tunggu panen berikutnya.'}
                </div>
                {!otherVariantInStock && (
                  <div className="pt-3">
                    <StockAlertForm productId={product.id} />
                  </div>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-4">
                <span className="font-bold text-slate-800 text-sm">Jumlah:</span>
                <QuantitySelector
                  quantity={quantity}
                  onIncrease={() => setQuantity((q) => Math.min(q + 1, stock))}
                  onDecrease={() => setQuantity((q) => Math.max(q - 1, 1))}
                  max={stock}
                  size="md"
                />
                <span className="text-xs text-slate-500 font-medium">
                  Total: <strong className="text-emerald-700 text-sm">{formatRupiah(currentPrice * quantity)}</strong>
                </span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
              <Button
                variant="outline"
                size="lg"
                onClick={handleAddToCart}
                disabled={stock <= 0}
                fullWidth
                className="font-bold"
              >
                <ShoppingBag className="w-5 h-5 text-emerald-700" />
                <span>{stock <= 0 ? 'Stok Habis' : '+ Keranjang'}</span>
              </Button>

              <Button
                variant="primary"
                size="lg"
                onClick={handleBuyNow}
                disabled={stock <= 0}
                fullWidth
                className="font-extrabold bg-emerald-700 hover:bg-emerald-800 shadow-lg shadow-emerald-600/30 disabled:bg-slate-300 disabled:shadow-none"
              >
                <span>{stock <= 0 ? 'Stok Habis' : 'Beli Sekarang'}</span>
              </Button>
            </div>

            {/* Guarantee badges */}
            <div className="flex items-center justify-around pt-3 text-xs text-slate-500 font-medium border-t border-slate-100">
              <span className="flex items-center gap-1">
                <ShieldCheck className="w-4 h-4 text-emerald-700" />
                <span>Jaminan Segar</span>
              </span>
              <span className="flex items-center gap-1">
                <Truck className="w-4 h-4 text-emerald-700" />
                <span>Pengiriman Cepat</span>
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Related Products */}
      {relatedProducts.length > 0 && (
        <section className="space-y-6 pt-6">
          <h2 className="text-2xl font-extrabold text-slate-900">Produk Terkait Dalam Kategori Ini</h2>
          <ProductGrid products={relatedProducts} />
        </section>
      )}
    </div>
  );
}
