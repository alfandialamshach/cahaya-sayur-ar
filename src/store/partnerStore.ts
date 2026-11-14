import { create } from 'zustand';
import { runMutation } from '@/src/store/mutation';
import {
  fetchPartnersFromBackend,
  adminCreatePartner,
  adminUpdatePartner,
  adminDeletePartner,
} from '@/src/services/api';

export interface Partner {
  id: number;
  name: string;
  category: 'Pemasok / Supplier' | 'Warung & Resto' | 'Catering & Hajatan';
  description?: string;
  logoUrl?: string;
}

interface PartnerStoreState {
  partners: Partner[];
  load: () => Promise<void>;
  addPartner: (partner: Omit<Partner, 'id'>) => Promise<boolean>;
  updatePartner: (id: number, partner: Partial<Omit<Partner, 'id'>>) => Promise<boolean>;
  deletePartner: (id: number) => Promise<boolean>;
}

export const usePartnerStore = create<PartnerStoreState>()((set, get) => {
  const mutate = (action: () => Promise<void>) => runMutation(action, get().load, 'Gagal menyimpan mitra');

  return {
    partners: [],

    load: async () => {
      try {
        set({ partners: await fetchPartnersFromBackend() });
      } catch {
        // Biarkan daftar sebelumnya bila server tidak terjangkau.
      }
    },

    addPartner: (partner) => mutate(() => adminCreatePartner(partner)),

    updatePartner: (id, updated) => {
      const current = get().partners.find((p) => p.id === id);
      if (!current) return Promise.resolve(false);
      return mutate(() => adminUpdatePartner(id, { ...current, ...updated }));
    },

    deletePartner: (id) => mutate(() => adminDeletePartner(id)),
  };
});
