import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { InvoiceData } from '@/src/components/InvoiceModal';
import { HajatanInvoiceData } from '@/src/components/HajatanInvoiceModal';

export interface OrderRecord {
  id: string;
  type: 'checkout' | 'hajatan';
  createdAt: string;
  status: 'PENDING' | 'DIPROSES' | 'SELESAI' | 'DIBATALKAN';
  checkoutData?: InvoiceData;
  hajatanData?: HajatanInvoiceData;
}

interface OrderStoreState {
  orders: OrderRecord[];
  setOrders: (orders: OrderRecord[]) => void;
  addCheckoutOrder: (invoice: InvoiceData) => void;
  addHajatanOrder: (hajatan: HajatanInvoiceData) => void;
  updateOrderStatus: (id: string, status: OrderRecord['status']) => void;
  deleteOrder: (id: string) => void;
  clearAllOrders: () => void;
}

export const useOrderStore = create<OrderStoreState>()(
  persist(
    (set, get) => ({
      orders: [],

      setOrders: (orders: OrderRecord[]) => {
        set({ orders });
      },

      addCheckoutOrder: (invoice: InvoiceData) => {
        const newRecord: OrderRecord = {
          id: invoice.orderId,
          type: 'checkout',
          createdAt: invoice.date,
          status: 'PENDING',
          checkoutData: invoice,
        };
        set({ orders: [newRecord, ...get().orders] });
      },

      addHajatanOrder: (hajatan: HajatanInvoiceData) => {
        const newRecord: OrderRecord = {
          id: hajatan.requestId,
          type: 'hajatan',
          createdAt: hajatan.date,
          status: 'PENDING',
          hajatanData: hajatan,
        };
        set({ orders: [newRecord, ...get().orders] });
      },

      updateOrderStatus: (id: string, status: OrderRecord['status']) => {
        const updated = get().orders.map((order) => {
          if (order.id === id) {
            return { ...order, status };
          }
          return order;
        });
        set({ orders: updated });
      },

      deleteOrder: (id: string) => {
        set({ orders: get().orders.filter((order) => order.id !== id) });
      },

      clearAllOrders: () => {
        set({ orders: [] });
      },
    }),
    {
      name: 'cahaya_admin_orders_store',
      storage: createJSONStorage(() => localStorage),
    }
  )
);
