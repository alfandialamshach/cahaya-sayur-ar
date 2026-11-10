export interface ProductVariant {
  id: string;
  name: string;
  price: number;
  originalPrice?: number;
  unit?: string;
  stock?: number;
}

export interface Product {
  id: number;
  name: string;
  slug: string;
  description: string;
  price: number;
  originalPrice?: number;
  category: CategorySlug;
  categoryName: string;
  unit: string;
  image: string;
  stock: number;
  featured: boolean;
  isNew?: boolean;
  rating: number;
  reviewsCount: number;
  origin?: string;
  variants?: ProductVariant[];
  nutrition?: {
    calories?: string;
    vitamin?: string;
    shelfLife?: string;
  };
}

export type CategorySlug = 
  | 'sayuran'
  | 'bumbu-dapur'
  | 'kebutuhan-pokok'
  | 'paket-hemat';

export interface CategoryInfo {
  id: string;
  name: string;
  slug: CategorySlug;
  description: string;
  iconName: string;
  itemCount: number;
  gradient: string;
}

export interface CartItem {
  product: Product;
  selectedVariant?: ProductVariant;
  quantity: number;
  note?: string;
}

export type SortOption = 'rekomendasi' | 'harga-terendah' | 'harga-tertinggi' | 'terbaru';
