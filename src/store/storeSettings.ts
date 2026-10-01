import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface StoreSettingsState {
  isClosed: boolean;
  closedNotice: string;
  reopenDate: string;
  setStoreStatus: (isClosed: boolean, closedNotice?: string, reopenDate?: string) => void;
}

export const useStoreSettings = create<StoreSettingsState>()(
  persist(
    (set) => ({
      isClosed: false,
      closedNotice: 'Toko sedang libur sementara. Anda tetap dapat melihat katalog produk dan pesanan akan diproses saat toko kembali buka.',
      reopenDate: '',
      setStoreStatus: (isClosed, closedNotice, reopenDate) =>
        set((state) => ({
          isClosed,
          closedNotice: closedNotice !== undefined ? closedNotice : state.closedNotice,
          reopenDate: reopenDate !== undefined ? reopenDate : state.reopenDate,
        })),
    }),
    {
      name: 'cahaya_store_settings',
    }
  )
);
