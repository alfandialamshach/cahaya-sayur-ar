import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { CartItem } from '@/src/types/product';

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
  addPromoCode: (promo: Omit<PromoCode, 'id'>) => void;
  updatePromoCode: (id: string, updated: Partial<PromoCode>) => void;
  deletePromoCode: (id: string) => void;
  togglePromoStatus: (id: string) => void;
  validatePromoCode: (code: string, subtotal: number, cartItems?: CartItem[]) => PromoValidationResult;
}

export const INITIAL_PROMOS: PromoCode[] = [
  {
    id: 'promo-segar10',
    code: 'SEGAR10',
    discountType: 'percentage',
    discountValue: 10,
    minSubtotal: 0,
    isActive: true,
    description: 'Diskon 10% untuk seluruh produk toko',
    applicableScope: 'all',
  },
  {
    id: 'promo-bayam20',
    code: 'BAYAM20',
    discountType: 'percentage',
    discountValue: 20,
    minSubtotal: 0,
    isActive: true,
    description: 'Diskon khusus 20% untuk produk Bayam Segar Hydroponik',
    applicableScope: 'product',
    applicableProductId: 1,
    applicableProductName: 'Bayam Segar Hydroponik',
  },
  {
    id: 'promo-bumbu5k',
    code: 'BUMBU5K',
    discountType: 'fixed',
    discountValue: 5000,
    minSubtotal: 15000,
    isActive: true,
    description: 'Potongan Rp 5.000 khusus kategori Bumbu Dapur',
    applicableScope: 'category',
    applicableCategory: 'bumbu-dapur',
  },
];

export const usePromoStore = create<PromoStoreState>()(
  persist(
    (set, get) => ({
      promos: INITIAL_PROMOS,

      addPromoCode: (newPromoData) => {
        const id = `promo-${Date.now()}`;
        const newPromo: PromoCode = {
          ...newPromoData,
          id,
          code: newPromoData.code.trim().toUpperCase(),
        };
        set({ promos: [newPromo, ...get().promos] });
      },

      updatePromoCode: (id, updated) => {
        const updatedList = get().promos.map((p) => {
          if (p.id === id) {
            return {
              ...p,
              ...updated,
              code: updated.code ? updated.code.trim().toUpperCase() : p.code,
            };
          }
          return p;
        });
        set({ promos: updatedList });
      },

      deletePromoCode: (id) => {
        set({ promos: get().promos.filter((p) => p.id !== id) });
      },

      togglePromoStatus: (id) => {
        const updatedList = get().promos.map((p) => {
          if (p.id === id) {
            return { ...p, isActive: !p.isActive };
          }
          return p;
        });
        set({ promos: updatedList });
      },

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
          const formatRp = new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(found.minSubtotal);
          return {
            isValid: false,
            message: `Minimal belanja untuk kode "${formattedCode}" adalah ${formatRp}.`,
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
    }),
    {
      name: 'cahaya_promos_store',
      storage: createJSONStorage(() => localStorage),
    }
  )
);
