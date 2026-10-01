import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export interface Partner {
  id: number;
  name: string;
  category: 'Pemasok / Supplier' | 'Warung & Resto' | 'Catering & Hajatan';
  description?: string;
  logoUrl?: string;
}

const DEFAULT_PARTNERS: Partner[] = [
  {
    id: 1,
    name: 'Warung Makan Bu Yanti',
    category: 'Warung & Resto',
    description: 'Pelanggan rutin sayuran harian Wangon',
  },
  {
    id: 2,
    name: 'Katering Berkah Kalipetung',
    category: 'Catering & Hajatan',
    description: 'Pasokan borongan acara hajatan',
  },
  {
    id: 3,
    name: 'Kelompok Tani Kalipetung',
    category: 'Pemasok / Supplier',
    description: 'Mitra pemasok sayur hijau segar',
  },
  {
    id: 4,
    name: 'Resto Sambal Desa Wangon',
    category: 'Warung & Resto',
    description: 'Pasokan bumbu & cabai harian',
  },
];

interface PartnerStoreState {
  partners: Partner[];
  addPartner: (partner: Omit<Partner, 'id'>) => void;
  updatePartner: (id: number, partner: Partial<Omit<Partner, 'id'>>) => void;
  deletePartner: (id: number) => void;
}

export const usePartnerStore = create<PartnerStoreState>()(
  persist(
    (set) => ({
      partners: DEFAULT_PARTNERS,
      addPartner: (newPartner) =>
        set((state) => ({
          partners: [
            ...state.partners,
            { ...newPartner, id: Date.now() },
          ],
        })),
      updatePartner: (id, updated) =>
        set((state) => ({
          partners: state.partners.map((p) =>
            p.id === id ? { ...p, ...updated } : p
          ),
        })),
      deletePartner: (id) =>
        set((state) => ({
          partners: state.partners.filter((p) => p.id !== id),
        })),
    }),
    {
      name: 'cahaya-sayur-partners',
    }
  )
);
