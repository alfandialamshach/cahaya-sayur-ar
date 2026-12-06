import type { Product, ProductVariant } from '@/src/types/product';

/**
 * Stok yang bisa dibeli sekarang. Produk bervarian dijual per varian: stok produknya tidak ikut berkurang saat
 * varian terjual, jadi yang dipakai adalah stok varian terpilih (atau jumlah semua varian bila belum memilih).
 */
export function availableStock(product: Product, variant?: ProductVariant): number {
  if (product.variants && product.variants.length > 0) {
    return variant ? (variant.stock ?? 0) : product.variants.reduce((total, v) => total + (v.stock ?? 0), 0);
  }
  return product.stock;
}

/** Varian awal yang dipilih: yang pertama masih ada stok, supaya tombol beli tidak mulai dari varian yang habis. */
export function defaultVariant(product: Product): ProductVariant | undefined {
  const list = product.variants ?? [];
  return list.find((v) => (v.stock ?? 0) > 0) ?? list[0];
}
