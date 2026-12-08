import { create } from 'zustand';
import { runMutation } from '@/src/store/mutation';
import { fetchStoreSettingsFromBackend, adminSaveStoreSettings, type SlotCutoff } from '@/src/services/api';

interface StoreSettingsState {
  isClosed: boolean;
  closedNotice: string;
  reopenDate: string;
  deliveryCutoffs: Record<string, SlotCutoff>;
  /** Tanggal antar paling awal per slot, dihitung server. */
  nextDeliveryDates: Record<string, string>;
  setDeliveryCutoffs: (cutoffs: Record<string, SlotCutoff>) => Promise<boolean>;
  load: () => Promise<void>;
  setStoreStatus: (isClosed: boolean, closedNotice?: string, reopenDate?: string) => Promise<boolean>;
}

export const useStoreSettings = create<StoreSettingsState>()((set, get) => ({
  isClosed: false,
  closedNotice: '',
  reopenDate: '',
  deliveryCutoffs: {},
  nextDeliveryDates: {},

  load: async () => {
    try {
      const data = await fetchStoreSettingsFromBackend();
      set({
        isClosed: data.isClosed,
        closedNotice: data.closedNotice ?? '',
        reopenDate: data.reopenDate ?? '',
        deliveryCutoffs: data.deliveryCutoffs ?? {},
        nextDeliveryDates: data.nextDeliveryDates ?? {},
      });
    } catch {
      // Biarkan status sebelumnya bila server tidak terjangkau.
    }
  },

  setDeliveryCutoffs: (deliveryCutoffs) =>
    runMutation(() => adminSaveStoreSettings({ deliveryCutoffs }), get().load, 'Gagal menyimpan batas jam pesan'),

  setStoreStatus: (isClosed, closedNotice, reopenDate) =>
    runMutation(
      () => adminSaveStoreSettings({ isClosed, closedNotice, reopenDate }),
      get().load,
      'Gagal menyimpan status toko',
    ),
}));
