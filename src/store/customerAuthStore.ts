import { create } from 'zustand';
import { fetchSessionUser, logoutSession, type SessionUser } from '@/src/services/api';
import { useUserProfileStore } from '@/src/store/userProfileStore';
import { useOrderStore } from '@/src/store/orderStore';

export type CustomerUser = SessionUser;

// Sesi hidup di cookie HttpOnly. Store ini hanya cermin di memori (tidak ditulis ke storage browser)
// dan dipulihkan lewat hydrate() dari /auth/me.
interface CustomerAuthState {
  customer: CustomerUser | null;
  isAuthenticated: boolean;
  isHydrated: boolean;
  hydrate: () => Promise<void>;
  login: (user: CustomerUser) => void;
  logout: () => void;
  updatePhone: (phone: string) => void;
}

export const useCustomerAuthStore = create<CustomerAuthState>()((set) => ({
  customer: null,
  isAuthenticated: false,
  isHydrated: false,
  hydrate: async () => {
    const user = await fetchSessionUser();
    // Cookie milik admin tidak dianggap sesi pembeli.
    const customer = user?.role === 'customer' ? user : null;
    set({ customer, isAuthenticated: !!customer, isHydrated: true });
  },
  login: (user) => set({ customer: user, isAuthenticated: true, isHydrated: true }),
  logout: () => {
    void logoutSession();
    // Data pribadi di perangkat ikut dihapus saat keluar.
    useUserProfileStore.getState().clearProfile();
    useOrderStore.getState().clearOrders();
    set({ customer: null, isAuthenticated: false });
  },
  updatePhone: (phone) =>
    set((state) => ({
      customer: state.customer ? { ...state.customer, phone } : null,
    })),
}));
