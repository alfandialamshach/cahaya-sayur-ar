import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { Product } from '@/src/types/product';

interface FavoriteState {
  favorites: Product[];
  toggleFavorite: (product: Product) => void;
  isFavorite: (productId: number) => boolean;
}

export const useFavoriteStore = create<FavoriteState>()(
  persist(
    (set, get) => ({
      favorites: [],

      toggleFavorite: (product: Product) => {
        const current = get().favorites;
        const exists = current.some((p) => p.id === product.id);

        if (exists) {
          set({ favorites: current.filter((p) => p.id !== product.id) });
        } else {
          set({ favorites: [...current, product] });
        }
      },

      isFavorite: (productId: number) => {
        return get().favorites.some((p) => p.id === productId);
      },
    }),
    {
      name: 'cahaya-sayur-favorites',
      storage: createJSONStorage(() => localStorage),
    },
  ),
);
