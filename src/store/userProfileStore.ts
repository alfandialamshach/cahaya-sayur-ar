import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';

interface UserProfile {
  fullName: string;
  whatsapp: string;
  address: string;
  subDistrict: string;
  city: string;
}

interface UserProfileState {
  profile: UserProfile | null;
  saveProfile: (profile: UserProfile) => void;
  clearProfile: () => void;
}

export const useUserProfileStore = create<UserProfileState>()(
  persist(
    (set) => ({
      profile: null,
      saveProfile: (newProfile) => set({ profile: newProfile }),
      clearProfile: () => set({ profile: null }),
    }),
    {
      name: 'cahaya_user_profile_store',
      // sessionStorage: data pribadi (alamat, WA) hilang saat tab ditutup dan dihapus saat logout.
      storage: createJSONStorage(() => sessionStorage),
    },
  ),
);
