import { create } from 'zustand';

interface ConfirmRequest {
  message: string;
  confirmLabel: string;
  danger: boolean;
}

interface ConfirmState {
  request: ConfirmRequest | null;
  resolve: ((ok: boolean) => void) | null;
  ask: (message: string, opts?: { confirmLabel?: string; danger?: boolean }) => Promise<boolean>;
  answer: (ok: boolean) => void;
}

export const useConfirmStore = create<ConfirmState>((set, get) => ({
  request: null,
  resolve: null,
  ask: (message, opts = {}) => {
    // Permintaan baru menolak permintaan yang masih menggantung agar tidak ada promise yang tertinggal.
    get().resolve?.(false);
    return new Promise<boolean>((resolve) =>
      set({
        request: { message, confirmLabel: opts.confirmLabel ?? 'Ya, lanjutkan', danger: opts.danger ?? true },
        resolve,
      }),
    );
  },
  answer: (ok) => {
    get().resolve?.(ok);
    set({ request: null, resolve: null });
  },
}));

/** Pengganti window.confirm: `if (!(await askConfirm('...'))) return;` */
export const askConfirm = (message: string, opts?: { confirmLabel?: string; danger?: boolean }) =>
  useConfirmStore.getState().ask(message, opts);
