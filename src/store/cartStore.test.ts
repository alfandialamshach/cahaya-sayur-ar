import { beforeEach, describe, expect, it } from 'vitest';
import { useCartStore } from './cartStore';
import type { Product } from '@/src/types/product';

const product = (over: Partial<Product> = {}): Product =>
  ({
    id: 1,
    name: 'Bayam',
    slug: 'bayam',
    description: '',
    price: 5000,
    category: 'sayuran',
    categoryName: 'Sayuran',
    unit: 'ikat',
    image: '',
    stock: 10,
    featured: false,
    rating: 0,
    reviewsCount: 0,
    origin: 'Lokal',
    ...over,
  }) as Product;

describe('cart store', () => {
  beforeEach(() => useCartStore.getState().clearCart());

  it('menambah, menaikkan, dan menurunkan jumlah; total dihitung dari harga', () => {
    const s = useCartStore.getState();
    s.addItem(product(), 2);
    s.addItem(product(), 1);
    expect(useCartStore.getState().getItemCount()).toBe(3);
    expect(useCartStore.getState().getTotal()).toBe(15000);

    s.decreaseQuantity(1);
    expect(useCartStore.getState().getItemCount()).toBe(2);
    s.decreaseQuantity(1);
    s.decreaseQuantity(1);
    expect(useCartStore.getState().items).toHaveLength(0);
  });

  it('refreshFromServer memperbarui harga dan membuang produk yang tak dijual', () => {
    const s = useCartStore.getState();
    s.addItem(product({ id: 1 }), 1);
    s.addItem(product({ id: 2, name: 'Cabai', price: 30000 }), 1);

    s.refreshFromServer([product({ id: 1, price: 6000 })]);

    const items = useCartStore.getState().items;
    expect(items).toHaveLength(1);
    expect(items[0].product.price).toBe(6000);
  });

  it('refreshFromServer membuang varian yang sudah tidak ada', () => {
    const variant = { id: 'v1', name: '250 gram', price: 9000, unit: '250 gram', stock: 5 };
    const s = useCartStore.getState();
    s.addItem(product({ variants: [variant] }), 1, variant);

    s.refreshFromServer([product({ variants: [] })]);
    expect(useCartStore.getState().items).toHaveLength(0);
  });
});
