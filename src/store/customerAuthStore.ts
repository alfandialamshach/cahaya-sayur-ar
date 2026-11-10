import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';

export interface CustomerUser {
  id: number;
  username: string;
  fullName: string;
  email: string;
  avatar?: string;
  googleId?: string;
  phone?: string;
  role: 'customer' | 'admin';
}

interface CustomerAuthState {
  customer: CustomerUser | null;
  token: string | null;
  isAuthenticated: boolean;
  isHydrated: boolean;
  setHydrated: (val: boolean) => void;
  login: (user: CustomerUser, token: string) => void;
  logout: () => void;
  updatePhone: (phone: string) => void;
}

export const useCustomerAuthStore = create<CustomerAuthState>()(
  persist(
    (set) => ({
      customer: null,
      token: null,
      isAuthenticated: false,
      isHydrated: false,
      setHydrated: (val) => set({ isHydrated: val }),
      login: (user, token) => {
        if (typeof window !== 'undefined') {
          sessionStorage.setItem('cahaya_customer_jwt', token);
          localStorage.setItem('cahaya_customer_auth', 'true');
        }
        set({
          customer: user,
          token,
          isAuthenticated: true,
          isHydrated: true,
        });
      },
      logout: () => {
        if (typeof window !== 'undefined') {
          sessionStorage.removeItem('cahaya_customer_jwt');
          localStorage.removeItem('cahaya_customer_auth');
        }
        set({
          customer: null,
          token: null,
          isAuthenticated: false,
        });
      },
      updatePhone: (phone) =>
        set((state) => ({
          customer: state.customer ? { ...state.customer, phone } : null,
        })),
    }),
    {
      name: 'cahaya_customer_auth_store',
      storage: createJSONStorage(() => localStorage),
      onRehydrateStorage: () => (state) => {
        if (state) {
          state.setHydrated(true);
          if (state.customer && state.token) {
            state.isAuthenticated = true;
          }
        }
      },
    }
  )
);
