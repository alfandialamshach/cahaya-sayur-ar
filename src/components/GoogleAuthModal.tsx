'use client';

import { useEffect, useRef, useState } from 'react';
import { X, CheckCircle, ShieldCheck } from 'lucide-react';
import { useCustomerAuthStore, CustomerUser } from '@/src/store/customerAuthStore';
import { useUserProfileStore } from '@/src/store/userProfileStore';
import { useToastStore } from '@/src/store/toastStore';
import { authLoginWithGoogle } from '@/src/services/api';

const GOOGLE_CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || '';
const GSI_SRC = 'https://accounts.google.com/gsi/client';

interface GoogleIdApi {
  initialize: (cfg: { client_id: string; callback: (r: { credential: string }) => void }) => void;
  renderButton: (el: HTMLElement, opts: Record<string, unknown>) => void;
}

declare global {
  interface Window {
    google?: { accounts: { id: GoogleIdApi } };
  }
}

function loadGsi(): Promise<void> {
  return new Promise((resolve, reject) => {
    if (window.google?.accounts?.id) return resolve();
    const existing = document.querySelector<HTMLScriptElement>(`script[src="${GSI_SRC}"]`);
    const script = existing ?? document.createElement('script');
    script.addEventListener('load', () => resolve());
    script.addEventListener('error', () => reject(new Error('gsi')));
    if (!existing) {
      script.src = GSI_SRC;
      script.async = true;
      document.head.appendChild(script);
    }
  });
}

interface GoogleAuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: (user: CustomerUser) => void;
}

export default function GoogleAuthModal({ isOpen, onClose, onSuccess }: GoogleAuthModalProps) {
  const [loading, setLoading] = useState(false);
  const [scriptError, setScriptError] = useState(false);
  const buttonRef = useRef<HTMLDivElement>(null);

  const login = useCustomerAuthStore((state) => state.login);
  const saveProfile = useUserProfileStore((state) => state.saveProfile);
  const existingProfile = useUserProfileStore((state) => state.profile);
  const showToast = useToastStore((state) => state.showToast);

  // Callback selalu memakai state terbaru tanpa memicu inisialisasi ulang tombol Google.
  const handleCredentialRef = useRef<(credential: string) => void>(() => {});
  const handleCredential = async (credential: string) => {
    setLoading(true);
    try {
      const res = await authLoginWithGoogle(credential);
      const customerUser: CustomerUser = {
        id: res.user.id,
        username: res.user.username,
        fullName: res.user.fullName,
        email: res.user.email,
        avatar: res.user.avatar,
        googleId: res.user.googleId,
        phone: res.user.phone,
        role: 'customer',
      };
      login(customerUser, res.token);
      saveProfile({
        fullName: customerUser.fullName,
        whatsapp: existingProfile?.whatsapp || customerUser.phone || '',
        address: existingProfile?.address || '',
        subDistrict: existingProfile?.subDistrict || '',
        city: existingProfile?.city || 'Kabupaten Banyumas',
      });
      showToast(`Berhasil masuk sebagai ${customerUser.fullName}!`, 'success');
      onSuccess?.(customerUser);
      onClose();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal masuk dengan Google. Silakan coba lagi.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    handleCredentialRef.current = handleCredential;
  });

  useEffect(() => {
    if (!isOpen || !GOOGLE_CLIENT_ID) return;
    let cancelled = false;
    loadGsi()
      .then(() => {
        if (cancelled || !buttonRef.current || !window.google) return;
        window.google.accounts.id.initialize({
          client_id: GOOGLE_CLIENT_ID,
          callback: (r) => handleCredentialRef.current(r.credential),
        });
        window.google.accounts.id.renderButton(buttonRef.current, {
          theme: 'outline',
          size: 'large',
          shape: 'pill',
          width: 320,
          text: 'continue_with',
        });
      })
      .catch(() => !cancelled && setScriptError(true));
    return () => {
      cancelled = true;
    };
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white rounded-3xl max-w-md w-full shadow-2xl border border-slate-100 overflow-hidden relative">
        <div className="bg-gradient-to-r from-emerald-600 via-emerald-700 to-teal-800 p-6 text-white text-center relative">
          <button
            onClick={onClose}
            className="absolute top-4 right-4 p-2 rounded-full bg-white/20 hover:bg-white/30 text-white transition-colors cursor-pointer"
            aria-label="Tutup"
          >
            <X className="w-5 h-5" />
          </button>
          <h2 className="text-xl font-black">Masuk dengan Akun Google</h2>
          <p className="text-xs text-emerald-100 mt-1">
            Belanja sayuran segar Wangon lebih praktis, lacak pesanan &amp; nikmati promo spesial
          </p>
        </div>

        <div className="p-6 space-y-4">
          <div className="grid grid-cols-2 gap-2 text-[11px] bg-emerald-50/70 p-3 rounded-2xl border border-emerald-100">
            {['Checkout 1-Klik Otomatis', 'Pantau Status Kirim', 'Simpan Alamat Antar', 'Akses Promo Khusus Akun'].map(
              (label) => (
                <div key={label} className="flex items-center gap-1.5 font-semibold text-emerald-900">
                  <CheckCircle className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span>{label}</span>
                </div>
              )
            )}
          </div>

          {!GOOGLE_CLIENT_ID ? (
            <p className="text-center text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-2xl p-4">
              Masuk dengan Google belum tersedia. Silakan masuk atau daftar memakai email dan kata sandi.
            </p>
          ) : scriptError ? (
            <p className="text-center text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-2xl p-4">
              Gagal memuat Google. Periksa koneksi internet lalu buka kembali jendela ini.
            </p>
          ) : (
            <div className="flex flex-col items-center gap-2 min-h-[44px]">
              <div ref={buttonRef} />
              {loading && <p className="text-xs text-slate-500">Menghubungkan akun Google...</p>}
            </div>
          )}

          <div className="pt-2 text-center text-[10px] text-slate-400 flex items-center justify-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            <span>Data terlindungi aman &amp; tidak disebarluaskan.</span>
          </div>
        </div>
      </div>
    </div>
  );
}
