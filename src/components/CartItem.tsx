'use client';

import { useState } from 'react';
import Link from 'next/link';
import SafeImage from '@/src/components/SafeImage';
import { CartItem as CartItemType } from '@/src/types/product';
import { useCartStore } from '@/src/store/cartStore';
import { useToastStore } from '@/src/store/toastStore';
import QuantitySelector from './QuantitySelector';
import { Trash2, Sparkles } from 'lucide-react';
import { formatRupiah } from '@/src/utils/format';

interface CartItemProps {
  item: CartItemType;
}

export default function CartItem({ item }: CartItemProps) {
  const [imgError, setImgError] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const { increaseQuantity, decreaseQuantity, removeItem, updateItemNote } = useCartStore();
  const showToast = useToastStore((state) => state.showToast);

  const { product, selectedVariant, quantity } = item;
  const price = selectedVariant ? selectedVariant.price : product.price;
  const variantId = selectedVariant?.id;

  const handleRemove = () => {
    removeItem(product.id, variantId);
    showToast(
      `"${product.name}${selectedVariant ? ` (${selectedVariant.name})` : ''}" dihapus dari keranjang.`,
      'info',
    );
  };

  return (
    <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-100 shadow-sm hover:border-emerald-100 transition-all flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
      {/* Product Image & Meta */}
      <div className="flex items-start sm:items-center gap-3 sm:gap-4 flex-1 min-w-0 w-full">
        <Link
          href={`/produk/${product.slug}`}
          className="relative w-16 h-16 sm:w-20 sm:h-20 rounded-xl bg-emerald-50 overflow-hidden shrink-0 block border border-slate-100"
        >
          {imgError ? (
            <div className="w-full h-full flex items-center justify-center bg-emerald-100 text-emerald-700">
              <Sparkles className="w-6 h-6" />
            </div>
          ) : (
            <SafeImage
              src={product.image}
              alt={product.name}
              fill
              sizes="80px"
              className="object-cover"
              onError={() => setImgError(true)}
            />
          )}
        </Link>

        <div className="space-y-1 min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md">
              {product.categoryName}
            </span>
            {selectedVariant && (
              <span className="text-[11px] font-bold text-amber-800 bg-amber-100 px-2 py-0.5 rounded-md border border-amber-200">
                Varian: {selectedVariant.name}
              </span>
            )}
          </div>
          <Link
            href={`/produk/${product.slug}`}
            className="block hover:text-emerald-700 font-bold text-slate-900 text-sm sm:text-base leading-snug break-words"
          >
            {product.name}
          </Link>
          <div className="text-xs text-slate-500 font-medium">
            Harga Satuan: <span className="font-semibold text-slate-700">{formatRupiah(price)}</span> /{' '}
            {selectedVariant ? selectedVariant.name : product.unit}
          </div>
          <div className="pt-1.5">
            <input
              type="text"
              placeholder="Catatan (mis. minta yang masih muda)"
              value={item.note || ''}
              onChange={(e) => updateItemNote(product.id, variantId, e.target.value)}
              className="w-full text-xs px-2.5 py-1 bg-slate-50/80 hover:bg-slate-50 border border-slate-200/80 focus:border-emerald-500 rounded-lg text-slate-700 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-emerald-500 focus:bg-white transition-all"
            />
          </div>
        </div>
      </div>

      {/* Quantity & Subtotal controls */}
      <div className="flex items-center justify-between sm:justify-end gap-3 sm:gap-4 w-full sm:w-auto pt-3 sm:pt-0 border-t sm:border-t-0 border-slate-100">
        <QuantitySelector
          quantity={quantity}
          onIncrease={() => increaseQuantity(product.id, variantId)}
          onDecrease={() => decreaseQuantity(product.id, variantId)}
          max={selectedVariant?.stock ?? product.stock}
          size="sm"
        />

        <div className="text-right sm:min-w-[90px]">
          <div className="text-[11px] text-slate-500 font-medium">Subtotal</div>
          <div className="font-extrabold text-emerald-700 text-base">{formatRupiah(price * quantity)}</div>
        </div>

        {/* Delete Button / Confirm */}
        {showConfirm ? (
          <div className="flex items-center gap-1 bg-rose-50 p-1 rounded-xl border border-rose-200">
            <button
              onClick={handleRemove}
              className="px-2 py-1 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-lg transition-colors cursor-pointer"
            >
              Hapus
            </button>
            <button
              onClick={() => setShowConfirm(false)}
              className="px-2 py-1 bg-slate-200 hover:bg-slate-300 text-slate-700 text-xs font-bold rounded-lg transition-colors cursor-pointer"
            >
              Batal
            </button>
          </div>
        ) : (
          <button
            onClick={() => setShowConfirm(true)}
            className="p-2 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition-colors cursor-pointer"
            aria-label="Hapus item dari keranjang"
            title="Hapus item"
          >
            <Trash2 className="w-5 h-5" />
          </button>
        )}
      </div>
    </div>
  );
}
