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
  addCheckoutOrder: (invoice: InvoiceData) => void;
  addHajatanOrder: (hajatan: HajatanInvoiceData) => void;
  updateOrderStatus: (id: string, status: OrderRecord['status']) => void;
  deleteOrder: (id: string) => void;
  clearAllOrders: () => void;
}

export const useOrderStore = create<OrderStoreState>()(
  persist(
    (set, get) => ({
      orders: [
        {
          id: 'CS-AR-839201',
          type: 'checkout',
          createdAt: '28 September 2026, 08:30',
          status: 'DIPROSES',
          checkoutData: {
            orderId: 'CS-AR-839201',
            date: '28 September 2026, 08:30',
            fullName: 'Budi Santoso',
            whatsapp: '081329990699',
            address: 'Kalipetung RT 01/RW 02',
            subDistrict: 'Wangon',
            city: 'Kabupaten Banyumas',
            deliveryTime: 'Langsung Hari Ini (Same Day)',
            paymentMethod: 'QRIS',
            items: [
              { name: 'Bayam Segar Hydroponik', unit: '250 gram', price: 6500, quantity: 2 },
              { name: 'Wortel Impor Segar', unit: '500 gram', price: 9000, quantity: 1 },
              { name: 'Bumbu Dapur Komplit', unit: '1 paket', price: 15000, quantity: 1 }
            ],
            subtotal: 37000,
            shippingZoneName: 'Wangon Kota & Sekitarnya (0 - 5 km)',
            baseShippingFee: 10000,
            freeShippingSubsidy: 0,
            netShippingFee: 10000,
            grandTotal: 47000,
            notes: 'Titip di sekuriti jika rumah kosong'
          }
        },
        {
          id: 'HAJATAN-582910',
          type: 'hajatan',
          createdAt: '28 September 2026, 07:15',
          status: 'PENDING',
          hajatanData: {
            requestId: 'HAJATAN-582910',
            date: '28 September 2026, 07:15',
            fullName: 'Ibu Hj. Siti Aminah',
            whatsapp: '081329990699',
            eventType: 'Pernikahan / Resepsi',
            eventDate: '2026-10-05',
            eventTime: '06:00',
            budget: 'Rp 1.500.000',
            address: 'Desa Klapagading RT 02/03, Kec. Wangon',
            requestDetails: '• Wortel: 15 kg\n• Kentang: 15 kg\n• Cabai Merah Keriting: 10 kg\n• Bawang Merah: 10 kg\n• Bawang Putih: 8 kg\n• Tomat Segar: 10 kg',
            notes: 'Tolong dikemas per 5kg dalam karung/kantong rapi.'
          }
        }
      ],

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
