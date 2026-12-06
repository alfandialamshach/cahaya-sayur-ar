import { Product } from '@/src/types/product';
import ProductCard from './ProductCard';
import EmptyState from './EmptyState';

interface ProductGridProps {
  products: Product[];
  emptyMessage?: string;
}

export default function ProductGrid({ products, emptyMessage = 'Tidak ada produk ditemukan.' }: ProductGridProps) {
  if (products.length === 0) {
    return (
      <EmptyState
        title="Produk Tidak Ditemukan"
        description={emptyMessage}
        actionLabel="Lihat Semua Produk"
        actionHref="/produk"
      />
    );
  }

  return (
    <>
      <h2 className="sr-only">Daftar produk</h2>
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-6">
        {products.map((product) => (
          <ProductCard key={product.id} product={product} />
        ))}
      </div>
    </>
  );
}
