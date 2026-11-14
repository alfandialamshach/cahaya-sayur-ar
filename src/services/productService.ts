import { Product, CategoryInfo } from '@/src/types/product';

// Server-side memakai alamat internal Docker bila ada (API_INTERNAL_URL), bukan URL publik.
const API_URL = process.env.API_INTERNAL_URL || process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8080/api/v1';

/**
 * Ambil produk dari backend Go (sumber data tunggal). Mengembalikan [] bila backend
 * tidak terjangkau agar halaman tetap tampil dengan state kosong.
 */
export async function getProducts(): Promise<Product[]> {
  try {
    const res = await fetch(`${API_URL}/products`, {
      next: { revalidate: 10 },
      signal: AbortSignal.timeout(3000),
    });
    if (!res.ok) return [];
    const json = await res.json();
    return Array.isArray(json.data) ? (json.data as Product[]) : [];
  } catch {
    return [];
  }
}

export async function getProductBySlug(slug: string): Promise<Product | undefined> {
  const products = await getProducts();
  return products.find((p) => p.slug === slug);
}

export async function getCategories(): Promise<CategoryInfo[]> {
  try {
    const res = await fetch(`${API_URL}/categories`, {
      next: { revalidate: 10 },
      signal: AbortSignal.timeout(3000),
    });
    if (!res.ok) return [];
    const json = await res.json();
    return Array.isArray(json.data) ? (json.data as CategoryInfo[]) : [];
  } catch {
    return [];
  }
}
