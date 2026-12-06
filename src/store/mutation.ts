import { useToastStore } from '@/src/store/toastStore';

/**
 * Jalankan mutasi ke server lalu muat ulang daftar. Mengembalikan true bila berhasil;
 * bila gagal, pesan server ditampilkan sebagai toast dan hasilnya false.
 */
export async function runMutation(
  action: () => Promise<void>,
  reload: () => Promise<void>,
  fallbackMessage: string,
): Promise<boolean> {
  try {
    await action();
    await reload();
    return true;
  } catch (e) {
    useToastStore.getState().showToast(e instanceof Error ? e.message : fallbackMessage, 'error');
    return false;
  }
}
