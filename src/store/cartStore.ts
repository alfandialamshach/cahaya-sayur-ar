import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { Product, CartItem, ProductVariant } from '@/src/types/product';

interface CartState {
  items: CartItem[];
  addItem: (product: Product, quantity?: number, selectedVariant?: ProductVariant) => void;
  removeItem: (productId: number, variantId?: string) => void;
  increaseQuantity: (productId: number, variantId?: string) => void;
  decreaseQuantity: (productId: number, variantId?: string) => void;
  updateItemNote: (productId: number, variantId: string | undefined, note: string) => void;
  clearCart: () => void;
  refreshFromServer: (products: Product[]) => void;
  getTotal: () => number;
  getItemCount: () => number;
}

export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      items: [],

      addItem: (product: Product, quantity = 1, selectedVariant?: ProductVariant) => {
        const currentItems = get().items;
        const existingIndex = currentItems.findIndex(
          (item) => item.product.id === product.id && item.selectedVariant?.id === selectedVariant?.id
        );

        if (existingIndex > -1) {
          const updatedItems = [...currentItems];
          updatedItems[existingIndex].quantity += quantity;
          set({ items: updatedItems });
        } else {
          set({ items: [...currentItems, { product, selectedVariant, quantity }] });
        }
      },

      removeItem: (productId: number, variantId?: string) => {
        set({
          items: get().items.filter(
            (item) => !(item.product.id === productId && item.selectedVariant?.id === variantId)
          ),
        });
      },

      increaseQuantity: (productId: number, variantId?: string) => {
        const updatedItems = get().items.map((item) => {
          if (item.product.id === productId && item.selectedVariant?.id === variantId) {
            return { ...item, quantity: item.quantity + 1 };
          }
          return item;
        });
        set({ items: updatedItems });
      },

      decreaseQuantity: (productId: number, variantId?: string) => {
        const currentItems = get().items;
        const targetItem = currentItems.find(
          (item) => item.product.id === productId && item.selectedVariant?.id === variantId
        );

        if (targetItem && targetItem.quantity <= 1) {
          set({
            items: currentItems.filter(
              (item) => !(item.product.id === productId && item.selectedVariant?.id === variantId)
            ),
          });
        } else {
          const updatedItems = currentItems.map((item) => {
            if (item.product.id === productId && item.selectedVariant?.id === variantId) {
              return { ...item, quantity: item.quantity - 1 };
            }
            return item;
          });
          set({ items: updatedItems });
        }
      },

      updateItemNote: (productId: number, variantId: string | undefined, note: string) => {
        const updatedItems = get().items.map((item) => {
          if (item.product.id === productId && item.selectedVariant?.id === variantId) {
            return { ...item, note };
          }
          return item;
        });
        set({ items: updatedItems });
      },

      clearCart: () => {
        set({ items: [] });
      },

      // Samakan harga/nama/stok keranjang dengan data server; buang produk yang sudah tidak dijual.
      refreshFromServer: (products: Product[]) => {
        const byId = new Map(products.map((p) => [p.id, p]));
        set({
          items: get().items.flatMap((item) => {
            const fresh = byId.get(item.product.id);
            if (!fresh) return [];
            if (!item.selectedVariant) return [{ ...item, product: fresh }];
            const variant = fresh.variants?.find((v) => v.id === item.selectedVariant!.id);
            return variant ? [{ ...item, product: fresh, selectedVariant: variant }] : [];
          }),
        });
      },

      getTotal: () => {
        return get().items.reduce(
          (total, item) => {
            const price = item.selectedVariant ? item.selectedVariant.price : item.product.price;
            return total + price * item.quantity;
          },
          0
        );
      },

      getItemCount: () => {
        return get().items.reduce((count, item) => count + item.quantity, 0);
      },
    }),
    {
      name: 'cahaya-sayur-cart',
      storage: createJSONStorage(() => localStorage),
    }
  )
);
