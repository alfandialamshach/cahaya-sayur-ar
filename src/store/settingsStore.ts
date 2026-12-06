import { create } from 'zustand';
import { runMutation } from '@/src/store/mutation';
import { fetchStoreSettingsFromBackend, adminSaveStoreSettings } from '@/src/services/api';

interface StoreSettingsState {
  isClosed: boolean;
  closedNotice: string;
  reopenDate: string;
  load: () => Promise<void>;
  setStoreStatus: (isClosed: boolean, closedNotice?: string, reopenDate?: string) => Promise<boolean>;
}

export const useStoreSettings = create<StoreSettingsState>()((set, get) => ({
  isClosed: false,
  closedNotice: '',
  reopenDate: '',

  load: async () => {
    try {
      const { isClosed, closedNotice, reopenDate } = await fetchStoreSettingsFromBackend();
      set({ isClosed, closedNotice: closedNotice ?? '', reopenDate: reopenDate ?? '' });
    } catch {
      // Biarkan status sebelumnya bila server tidak terjangkau.
    }
  },

  setStoreStatus: (isClosed, closedNotice, reopenDate) =>
    runMutation(
      () => adminSaveStoreSettings({ isClosed, closedNotice, reopenDate }),
      get().load,
      'Gagal menyimpan status toko',
    ),
}));
