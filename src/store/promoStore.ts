import { create } from 'zustand';
import { CartItem } from '@/src/types/product';
import { runMutation } from '@/src/store/mutation';
import { formatRupiah } from '@/src/utils/format';
import {
  fetchPromosFromBackend,
  adminCreatePromo,
  adminUpdatePromo,
  adminTogglePromo,
  adminDeletePromo,
} from '@/src/services/api';

export interface PromoCode {
  id: string;
  code: string;
  discountType: 'percentage' | 'fixed';
  discountValue: number; // e.g., 10 for 10% or 5000 for Rp 5.000
  minSubtotal: number;
  isActive: boolean;
  description: string;
  applicableScope?: 'all' | 'category' | 'product';
  applicableCategory?: string; // e.g., 'sayuran'
  applicableProductId?: number; // e.g., 1 (Bayam Segar Hydroponik)
  applicableProductName?: string; // e.g., "Bayam Segar Hydroponik"
}

export interface PromoValidationResult {
  isValid: boolean;
  message: string;
  discountAmount: number;
  promo?: PromoCode;
}

interface PromoStoreState {
  promos: PromoCode[];
  load: () => Promise<void>;
  addPromoCode: (promo: Omit<PromoCode, 'id'>) => Promise<boolean>;
  updatePromoCode: (id: string, updated: Partial<PromoCode>) => Promise<boolean>;
  deletePromoCode: (id: string) => Promise<boolean>;
  togglePromoStatus: (id: string) => Promise<boolean>;
  validatePromoCode: (code: string, subtotal: number, cartItems?: CartItem[]) => PromoValidationResult;
}

export const usePromoStore = create<PromoStoreState>()((set, get) => {
  const mutate = (action: () => Promise<void>) => runMutation(action, get().load, 'Gagal menyimpan promo');

  return {
      promos: [],

      load: async () => {
        try {
          set({ promos: await fetchPromosFromBackend() });
        } catch {
          // Biarkan daftar sebelumnya bila server tidak terjangkau.
        }
      },

      addPromoCode: (data) => mutate(() => adminCreatePromo({ ...data, code: data.code.trim().toUpperCase() })),

      updatePromoCode: (id, updated) => {
        const current = get().promos.find((p) => p.id === id);
        if (!current) return Promise.resolve(false);
        const merged = { ...current, ...updated };
        return mutate(() => adminUpdatePromo(id, { ...merged, code: merged.code.trim().toUpperCase() }));
      },

      deletePromoCode: (id) => mutate(() => adminDeletePromo(id)),

      togglePromoStatus: (id) => mutate(() => adminTogglePromo(id)),

      validatePromoCode: (rawCode: string, subtotal: number, cartItems: CartItem[] = []): PromoValidationResult => {
        const formattedCode = rawCode.trim().toUpperCase();
        if (!formattedCode) {
          return { isValid: false, message: 'Masukkan kode voucher terlebih dahulu.', discountAmount: 0 };
        }

        const found = get().promos.find((p) => p.code === formattedCode);

        if (!found) {
          return { isValid: false, message: `Kode promo "${formattedCode}" tidak ditemukan.`, discountAmount: 0 };
        }

        if (!found.isActive) {
          return { isValid: false, message: `Kode promo "${formattedCode}" saat ini tidak aktif.`, discountAmount: 0 };
        }

        if (subtotal < found.minSubtotal) {
          return {
            isValid: false,
            message: `Minimal belanja untuk kode "${formattedCode}" adalah ${formatRupiah(found.minSubtotal)}.`,
            discountAmount: 0,
          };
        }

        // Check Product-specific or Category-specific scope
        let eligibleSubtotal = subtotal;

        if (found.applicableScope === 'product' && found.applicableProductId) {
          const matchingItems = cartItems.filter((item) => item.product.id === found.applicableProductId);
          if (matchingItems.length === 0) {
            return {
              isValid: false,
              message: `Voucher "${found.code}" khusus untuk produk "${found.applicableProductName || 'tertentu'}". Produk ini belum ada di keranjang.`,
              discountAmount: 0,
            };
          }
          eligibleSubtotal = matchingItems.reduce((sum, item) => sum + item.product.price * item.quantity, 0);
        } else if (found.applicableScope === 'category' && found.applicableCategory) {
          const matchingItems = cartItems.filter((item) => item.product.category === found.applicableCategory);
          if (matchingItems.length === 0) {
            return {
              isValid: false,
              message: `Voucher "${found.code}" khusus untuk kategori "${found.applicableCategory}". Belum ada produk kategori ini di keranjang.`,
              discountAmount: 0,
            };
          }
          eligibleSubtotal = matchingItems.reduce((sum, item) => sum + item.product.price * item.quantity, 0);
        }

        let discountAmount = 0;
        if (found.discountType === 'percentage') {
          discountAmount = Math.round((eligibleSubtotal * found.discountValue) / 100);
        } else {
          discountAmount = Math.min(eligibleSubtotal, found.discountValue);
        }

        return {
          isValid: true,
          message: `Voucher "${found.code}" berhasil dipasang!`,
          discountAmount,
          promo: found,
        };
      },
  };
});
