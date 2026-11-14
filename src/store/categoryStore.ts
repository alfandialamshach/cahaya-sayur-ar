import { create } from 'zustand';
import { CategoryInfo } from '@/src/types/product';
import { fetchCategories } from '@/src/services/api';

interface CategoryStoreState {
  categories: CategoryInfo[];
  load: () => Promise<void>;
}

export const useCategoryStore = create<CategoryStoreState>()((set) => ({
  categories: [],
  load: async () => {
    try {
      set({ categories: await fetchCategories() });
    } catch {
      // Biarkan daftar sebelumnya bila server tidak terjangkau.
    }
  },
}));
