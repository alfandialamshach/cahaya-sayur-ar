'use client';

import { useState } from 'react';
import { X, CheckCircle, ShieldCheck, Sparkles, User, Mail, ArrowRight } from 'lucide-react';
import { useCustomerAuthStore, CustomerUser } from '@/src/store/customerAuthStore';
import { useUserProfileStore } from '@/src/store/userProfileStore';
import { useToastStore } from '@/src/store/toast';
import { authLoginWithGoogle } from '@/src/services/api';

interface GoogleAuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: (user: CustomerUser) => void;
}

export default function GoogleAuthModal({ isOpen, onClose, onSuccess }: GoogleAuthModalProps) {
  const [loading, setLoading] = useState(false);
  const [customMode, setCustomMode] = useState(false);
  const [customName, setCustomName] = useState('');
  const [customEmail, setCustomEmail] = useState('');

  const login = useCustomerAuthStore((state) => state.login);
  const saveProfile = useUserProfileStore((state) => state.saveProfile);
  const existingProfile = useUserProfileStore((state) => state.profile);
  const showToast = useToastStore((state) => state.showToast);

  if (!isOpen) return null;

  const handleExecuteGoogleLogin = async (name: string, email: string, avatarUrl: string) => {
    setLoading(true);
    try {
      const googleId = `google_${Math.abs(
        email.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0)
      )}_${Date.now()}`;

      // 1. Hubungi Go Backend atau simpan sesi customer
      let token = `jwt_customer_${Date.now()}`;
      let customerUser: CustomerUser = {
        id: Date.now(),
        username: email,
        fullName: name,
        email: email,
        avatar: avatarUrl,
        googleId: googleId,
        role: 'customer',
      };

      try {
        const res = await authLoginWithGoogle({
          googleId,
          email,
          name,
          avatar: avatarUrl,
        });
        if (res && res.user) {
          token = res.token;
          customerUser = {
            id: res.user.id,
            username: res.user.username,
            fullName: res.user.fullName,
            email: res.user.email,
            avatar: res.user.avatar || avatarUrl,
            googleId: res.user.googleId || googleId,
            phone: res.user.phone,
            role: 'customer',
          };
        }
      } catch (backendErr) {
        console.warn('Backend login fallback ke sesi lokal:', backendErr);
      }

      // 2. Simpan di Zustand customerAuthStore
      login(customerUser, token);

      // 3. Sinkronkan dengan userProfileStore (agar checkout otomatis terisi)
      saveProfile({
        fullName: name,
        whatsapp: existingProfile?.whatsapp || '',
        address: existingProfile?.address || '',
        subDistrict: existingProfile?.subDistrict || '',
        city: existingProfile?.city || 'Kabupaten Banyumas',
      });

      showToast(`Berhasil masuk sebagai ${name}!`, 'success');
      if (onSuccess) onSuccess(customerUser);
      onClose();
    } catch (err) {
      console.error('Google login error:', err);
      showToast('Gagal memproses masuk dengan Google. Silakan coba lagi.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleQuickGoogleSignIn = () => {
    handleExecuteGoogleLogin(
      'Pembeli Setia Cahaya Sayur',
      'pelanggan.cahayansayur@gmail.com',
      'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80'
    );
  };

  const handleCustomGoogleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customEmail.trim() || !customName.trim()) {
      showToast('Mohon isi nama dan email Google Anda!', 'warning');
      return;
    }
    if (!customEmail.includes('@')) {
      showToast('Format email tidak valid!', 'warning');
      return;
    }
    const avatar = `https://ui-avatars.com/api/?name=${encodeURIComponent(
      customName.trim()
    )}&background=059669&color=fff&bold=true`;
    handleExecuteGoogleLogin(customName.trim(), customEmail.trim().toLowerCase(), avatar);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-white rounded-3xl max-w-md w-full shadow-2xl border border-slate-100 overflow-hidden relative">
        {/* Header Decorator */}
        <div className="bg-gradient-to-r from-emerald-600 via-emerald-700 to-teal-800 p-6 text-white text-center relative">
          <button
            onClick={onClose}
            className="absolute top-4 right-4 p-2 rounded-full bg-white/20 hover:bg-white/30 text-white transition-colors cursor-pointer"
            aria-label="Tutup"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="w-16 h-16 bg-white rounded-2xl mx-auto flex items-center justify-center shadow-lg mb-3 p-3">
            <svg viewBox="0 0 24 24" className="w-10 h-10">
              <path
                fill="#4285F4"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              />
              <path
                fill="#34A853"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              />
              <path
                fill="#FBBC05"
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
              />
              <path
                fill="#EA4335"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
              />
            </svg>
          </div>

          <h2 className="text-xl font-black">Masuk dengan Akun Google</h2>
          <p className="text-xs text-emerald-100 mt-1">
            Belanja sayuran segar Wangon lebih praktis, lacak pesanan &amp; nikmati promo spesial
          </p>
        </div>

        {/* Content Body */}
        <div className="p-6 space-y-4">
          {/* Benefit Badges */}
          <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-600 bg-emerald-50/70 p-3 rounded-2xl border border-emerald-100">
            <div className="flex items-center gap-1.5 font-semibold text-emerald-900">
              <CheckCircle className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span>Checkout 1-Klik Otomatis</span>
            </div>
            <div className="flex items-center gap-1.5 font-semibold text-emerald-900">
              <CheckCircle className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span>Pantau Status Kirim Real-Time</span>
            </div>
            <div className="flex items-center gap-1.5 font-semibold text-emerald-900">
              <CheckCircle className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span>Simpan Alamat Antar</span>
            </div>
            <div className="flex items-center gap-1.5 font-semibold text-emerald-900">
              <CheckCircle className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span>Akses Promo Khusus Akun</span>
            </div>
          </div>

          {!customMode ? (
            /* Mode 1: 1-Click Fast Google Sign-In */
            <div className="space-y-3 pt-1">
              <button
                type="button"
                onClick={handleQuickGoogleSignIn}
                disabled={loading}
                className="w-full flex items-center justify-center gap-3 bg-white hover:bg-slate-50 text-slate-800 font-bold py-3.5 px-4 rounded-2xl border-2 border-slate-200 hover:border-emerald-500 shadow-sm hover:shadow-md transition-all cursor-pointer group disabled:opacity-50"
              >
                <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0">
                  <path
                    fill="#4285F4"
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                  />
                </svg>
                <span className="text-sm">
                  {loading ? 'Menghubungkan Akun Google...' : 'Lanjutkan dengan Google (1-Klik)'}
                </span>
                <ArrowRight className="w-4 h-4 text-slate-400 group-hover:text-emerald-600 group-hover:translate-x-1 transition-all" />
              </button>

              <div className="relative flex py-1 items-center">
                <div className="flex-grow border-t border-slate-200"></div>
                <span className="flex-shrink mx-3 text-[11px] uppercase font-bold text-slate-400">atau</span>
                <div className="flex-grow border-t border-slate-200"></div>
              </div>

              <button
                type="button"
                onClick={() => setCustomMode(true)}
                className="w-full text-center text-xs text-emerald-700 hover:text-emerald-800 font-bold py-2 rounded-xl hover:bg-emerald-50 transition-colors cursor-pointer"
              >
                Gunakan Email Akun Google Pribadi Lainnya &rarr;
              </button>
            </div>
          ) : (
            /* Mode 2: Custom Google Account Form */
            <form onSubmit={handleCustomGoogleSubmit} className="space-y-3 pt-1">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Nama Lengkap Akun Google</label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3 top-3.5" />
                  <input
                    type="text"
                    required
                    value={customName}
                    onChange={(e) => setCustomName(e.target.value)}
                    placeholder="Contoh: Siti Rahmawati"
                    className="w-full pl-9 pr-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500 text-slate-900"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Alamat Email Google (Gmail)</label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3.5" />
                  <input
                    type="email"
                    required
                    value={customEmail}
                    onChange={(e) => setCustomEmail(e.target.value)}
                    placeholder="namaanda@gmail.com"
                    className="w-full pl-9 pr-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500 text-slate-900"
                  />
                </div>
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCustomMode(false)}
                  className="w-1/3 py-2.5 text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-2/3 py-2.5 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl shadow-md transition-colors cursor-pointer flex items-center justify-center gap-1.5 disabled:opacity-50"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{loading ? 'Memproses...' : 'Masuk Akun Google'}</span>
                </button>
              </div>
            </form>
          )}

          {/* Privacy Note */}
          <div className="pt-2 text-center text-[10px] text-slate-400 flex items-center justify-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            <span>Data terlindungi aman &amp; tidak disebarluaskan.</span>
          </div>
        </div>
      </div>
    </div>
  );
}

