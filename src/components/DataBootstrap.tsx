'use client';

import { useEffect } from 'react';
import { useCategoryStore } from '@/src/store/categoryStore';
import { usePromoStore } from '@/src/store/promoStore';
import { usePartnerStore } from '@/src/store/partnerStore';
import { useStoreSettings } from '@/src/store/settingsStore';

// Memuat data master dari backend sekali saat aplikasi dibuka.
export default function DataBootstrap() {
  useEffect(() => {
    useCategoryStore.getState().load();
    usePromoStore.getState().load();
    usePartnerStore.getState().load();
    useStoreSettings.getState().load();
  }, []);

  return null;
}
