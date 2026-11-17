'use client';

import { usePathname } from 'next/navigation';

/** Panel admin punya header sendiri: sembunyikan navbar dan footer toko di /admin. */
export default function HideOnAdmin({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  return pathname === '/admin' || pathname.startsWith('/admin/') ? null : <>{children}</>;
}
