import { describe, expect, it } from 'vitest';
import { availableStock, defaultVariant } from './stock';
import type { Product, ProductVariant } from '@/src/types/product';

const v = (id: string, stock: number): ProductVariant =>
  ({ id, name: id, price: 1000, stock, unit: 'g' }) as ProductVariant;
const plain = { id: 1, stock: 7 } as Product;
const varied = { id: 2, stock: 99, variants: [v('250g', 0), v('500g', 4), v('1kg', 6)] } as Product;

describe('availableStock', () => {
  it('produk tanpa varian memakai stok produk', () => {
    expect(availableStock(plain)).toBe(7);
  });

  it('produk bervarian memakai stok varian terpilih, bukan stok produk yang tidak ikut berkurang', () => {
    expect(availableStock(varied, varied.variants![0])).toBe(0);
    expect(availableStock(varied, varied.variants![1])).toBe(4);
  });

  it('tanpa varian terpilih, jumlah semua varian', () => {
    expect(availableStock(varied)).toBe(10);
  });
});

describe('defaultVariant', () => {
  it('memilih varian pertama yang masih ada stok', () => {
    expect(defaultVariant(varied)?.id).toBe('500g');
  });

  it('semua habis: tetap varian pertama; tanpa varian: undefined', () => {
    expect(defaultVariant({ variants: [v('a', 0), v('b', 0)] } as Product)?.id).toBe('a');
    expect(defaultVariant(plain)).toBeUndefined();
  });
});
