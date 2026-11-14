'use client';

import { useState, Suspense } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter, useSearchParams } from 'next/navigation';
import { useCustomerAuthStore, CustomerUser } from '@/src/store/customerAuthStore';
import { useUserProfileStore } from '@/src/store/userProfileStore';
import { useToastStore } from '@/src/store/toastStore';
import { useHydrated } from '@/src/hooks/useHydrated';
import GoogleAuthModal from '@/src/components/GoogleAuthModal';
import { 
  authLoginCustomer, 
  authRegisterCustomer 
} from '@/src/services/api';
import { 
  User, 
  Mail, 
  Lock, 
  Phone, 
  Eye, 
  EyeOff, 
  ArrowRight, 
  LogOut, 
  ShoppingBag, 
  PackageCheck, 
  ShieldCheck 
} from 'lucide-react';

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectPath = searchParams.get('redirect') || '/';
  const isHydrated = useHydrated();

  const { customer, isAuthenticated, login, logout } = useCustomerAuthStore();
  const saveProfile = useUserProfileStore((state) => state.saveProfile);
  const showToast = useToastStore((state) => state.showToast);

  const [activeTab, setActiveTab] = useState<'login' | 'register'>('login');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [isGoogleModalOpen, setIsGoogleModalOpen] = useState(false);

  // Form State: Login
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Form State: Register
  const [registerName, setRegisterName] = useState('');
  const [registerEmail, setRegisterEmail] = useState('');
  const [registerPhone, setRegisterPhone] = useState('');
  const [registerPassword, setRegisterPassword] = useState('');

  const handleStandardLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!loginEmail.trim() || !loginPassword.trim()) {
      showToast('Mohon isi email dan kata sandi Anda!', 'warning');
      return;
    }

    setLoading(true);
    try {
      const res = await authLoginCustomer(loginEmail.trim(), loginPassword);
      if (res && res.user) {
        const loggedUser: CustomerUser = {
          id: res.user.id,
          username: res.user.username,
          fullName: res.user.fullName,
          email: res.user.email,
          avatar: res.user.avatar,
          phone: res.user.phone,
          googleId: res.user.googleId,
          role: 'customer',
        };

        login(loggedUser);
        saveProfile({
          fullName: loggedUser.fullName,
          whatsapp: loggedUser.phone || '',
          address: '',
          subDistrict: '',
          city: 'Kabupaten Banyumas',
        });

        showToast(`Selamat datang kembali, ${loggedUser.fullName}!`, 'success');
        router.push(redirectPath);
      }
    } catch (err: unknown) {
      const error = err as Error;
      showToast(error.message || 'Gagal masuk akun. Periksa email & kata sandi.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleStandardRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!registerName.trim() || !registerEmail.trim() || !registerPassword.trim()) {
      showToast('Mohon lengkapi seluruh formulir pendaftaran!', 'warning');
      return;
    }
    if (registerPassword.length < 8) {
      showToast('Kata sandi minimal 8 karakter demi keamanan akun!', 'warning');
      return;
    }

    setLoading(true);
    try {
      const res = await authRegisterCustomer({
        fullName: registerName.trim(),
        email: registerEmail.trim(),
        password: registerPassword,
        phone: registerPhone.trim(),
      });

      if (res && res.user) {
        const newUser: CustomerUser = {
          id: res.user.id,
          username: res.user.username,
          fullName: res.user.fullName,
          email: res.user.email,
          avatar: res.user.avatar,
          phone: res.user.phone,
          googleId: res.user.googleId,
          role: 'customer',
        };

        login(newUser);
        saveProfile({
          fullName: newUser.fullName,
          whatsapp: newUser.phone || registerPhone.trim(),
          address: '',
          subDistrict: '',
          city: 'Kabupaten Banyumas',
        });

        showToast(`Pendaftaran berhasil! Selamat datang, ${newUser.fullName}!`, 'success');
        router.push(redirectPath);
      }
    } catch (err: unknown) {
      const error = err as Error;
      showToast(error.message || 'Pendaftaran gagal. Silakan coba lagi.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSuccess = () => {
    router.push(redirectPath);
  };

  // 1. KONDISI SUDAH LOGIN: Tampilkan Profil & Hilangkan Form/Tombol Login
  if (isHydrated && isAuthenticated && customer) {
    return (
      <div className="min-h-[75vh] flex items-center justify-center p-4 bg-slate-50">
        <div className="bg-white rounded-3xl p-8 max-w-md w-full shadow-lg border border-slate-200 text-center space-y-6">
          <div className="relative w-20 h-20 mx-auto rounded-3xl overflow-hidden border-2 border-emerald-500 shadow-md bg-white">
            {customer.avatar ? (
              <Image
                src={customer.avatar}
                alt={customer.fullName}
                width={80}
                height={80}
                className="object-cover w-full h-full"
                unoptimized
              />
            ) : (
              <div className="w-full h-full bg-emerald-700 text-white text-3xl font-black flex items-center justify-center">
                {customer.fullName.charAt(0).toUpperCase()}
              </div>
            )}
            <span className="absolute bottom-1 right-1 w-4 h-4 bg-emerald-500 border-2 border-white rounded-full"></span>
          </div>

          <div className="space-y-1">
            <span className="text-[11px] font-bold uppercase tracking-wider bg-emerald-100 text-emerald-800 px-3 py-1 rounded-full">
              Sesi Anda Sedang Aktif
            </span>
            <h1 className="text-xl font-black text-slate-900 pt-2">{customer.fullName}</h1>
            <p className="text-xs text-slate-500">{customer.email}</p>
          </div>

          <div className="pt-2 space-y-3">
            <Link
              href="/pesanan-saya"
              className="w-full flex items-center justify-center gap-2 bg-emerald-700 hover:bg-emerald-800 text-white font-bold py-3 px-4 rounded-2xl shadow-md transition-all cursor-pointer text-xs"
            >
              <PackageCheck className="w-4 h-4" />
              <span>Lihat Riwayat Pesanan Saya</span>
            </Link>

            <Link
              href="/produk"
              className="w-full flex items-center justify-center gap-2 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold py-3 px-4 rounded-2xl transition-all cursor-pointer text-xs"
            >
              <ShoppingBag className="w-4 h-4" />
              <span>Lanjut Belanja Sayuran Segar</span>
            </Link>

            <button
              type="button"
              onClick={() => {
                logout();
                showToast('Anda telah berhasil keluar dari akun.', 'info');
              }}
              className="w-full flex items-center justify-center gap-2 text-rose-600 hover:bg-rose-50 font-bold py-2.5 px-4 rounded-xl transition-all cursor-pointer text-xs"
            >
              <LogOut className="w-4 h-4" />
              <span>Keluar dari Akun (Logout)</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // 2. KONDISI BELUM LOGIN: Form Standar Web + Bikin Akun Lewat Google
  return (
    <div className="min-h-[85vh] flex items-center justify-center py-12 px-4 sm:px-6 bg-slate-50">
      <div className="bg-white rounded-3xl max-w-md w-full shadow-xl border border-slate-200 overflow-hidden">
        
        {/* Header Decorator */}
        <div className="bg-gradient-to-r from-emerald-800 to-teal-900 p-6 sm:p-8 text-white text-center">
          <Link href="/" className="inline-block mb-3">
            <Image
              src="/logo.png"
              alt="Cahaya Sayur AR"
              width={160}
              height={50}
              className="h-10 w-auto mx-auto object-contain brightness-0 invert"
              priority
            />
          </Link>
          <h1 className="text-xl sm:text-2xl font-black">
            {activeTab === 'login' ? 'Masuk ke Akun Anda' : 'Daftar Akun Pembeli Baru'}
          </h1>
          <p className="text-xs text-emerald-100 mt-1">
            Belanja sayuran hidroponik &amp; bumbu segar Wangon lebih hemat dan praktis.
          </p>
        </div>

        {/* Tab Buttons: Masuk vs Daftar */}
        <div className="flex border-b border-slate-200 bg-slate-100/70 p-1.5">
          <button
            type="button"
            onClick={() => setActiveTab('login')}
            className={`w-1/2 py-2.5 text-xs font-bold rounded-2xl transition-all cursor-pointer ${
              activeTab === 'login'
                ? 'bg-white text-emerald-800 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Masuk (Login)
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('register')}
            className={`w-1/2 py-2.5 text-xs font-bold rounded-2xl transition-all cursor-pointer ${
              activeTab === 'register'
                ? 'bg-white text-emerald-800 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Daftar Akun Baru
          </button>
        </div>

        {/* Body Content */}
        <div className="p-6 sm:p-8 space-y-6">

          {/* OPSI 1: TOMBOL BIKIN AKUN / MASUK LEWAT GOOGLE */}
          <div className="space-y-2">
            <button
              type="button"
              onClick={() => setIsGoogleModalOpen(true)}
              className="w-full flex items-center justify-center gap-3 bg-white hover:bg-slate-50 text-slate-800 font-bold py-3.5 px-4 rounded-2xl border-2 border-slate-200 hover:border-emerald-500 shadow-sm hover:shadow-md transition-all cursor-pointer group"
            >
              <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
              </svg>
              <span className="text-xs sm:text-sm">
                {activeTab === 'login' ? 'Masuk dengan Akun Google (1-Klik)' : 'Bikin Akun Lewat Google (1-Klik Cepat)'}
              </span>
              <ArrowRight className="w-4 h-4 text-slate-500 group-hover:text-emerald-700 group-hover:translate-x-1 transition-all" />
            </button>
            <p className="text-[11px] text-center text-slate-500">
              {activeTab === 'register' 
                ? '⭐ Rekomendasi: Tanpa perlu buat password baru, langsung otomatis terdaftar lewat Google.' 
                : 'Akses instan dengan akun Google terdaftar.'}
            </p>
          </div>

          <div className="relative flex py-1 items-center">
            <div className="flex-grow border-t border-slate-200"></div>
            <span className="flex-shrink mx-3 text-[11px] uppercase font-bold text-slate-500">
              atau via formulir biasa
            </span>
            <div className="flex-grow border-t border-slate-200"></div>
          </div>

          {/* OPSI 2A: FORM LOGIN STANDAR */}
          {activeTab === 'login' && (
            <form onSubmit={handleStandardLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Email atau Nomor WhatsApp *</label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-500 absolute left-3.5 top-3.5" />
                  <input
                    type="text"
                    required
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    placeholder="nama@email.com atau 0812xxxx"
                    autoComplete="username"
                    className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 text-xs sm:text-sm rounded-xl font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-bold text-slate-700">Kata Sandi *</label>
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-3.5" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="Masukkan kata sandi"
                    autoComplete="current-password"
                    className="w-full pl-10 pr-10 py-2.5 bg-slate-50 border border-slate-200 text-xs sm:text-sm rounded-xl font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                    aria-pressed={showPassword}
                    className="absolute right-3.5 top-3 text-slate-500 hover:text-slate-600 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full bg-emerald-700 hover:bg-emerald-800 text-white font-bold py-3.5 rounded-2xl shadow-lg shadow-emerald-600/30 transition-all cursor-pointer text-xs sm:text-sm flex items-center justify-center gap-2 disabled:opacity-50"
              >
                <span>{loading ? 'Memproses Masuk...' : 'Masuk Sekarang'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <div className="text-center pt-2">
                <span className="text-xs text-slate-500">Belum punya akun? </span>
                <button
                  type="button"
                  onClick={() => setActiveTab('register')}
                  className="text-xs text-emerald-700 font-bold hover:underline cursor-pointer"
                >
                  Bikin Akun Baru di Sini
                </button>
              </div>
            </form>
          )}

          {/* OPSI 2B: FORM REGISTER STANDAR */}
          {activeTab === 'register' && (
            <form onSubmit={handleStandardRegister} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Nama Lengkap *</label>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-500 absolute left-3.5 top-3.5" />
                  <input
                    type="text"
                    required
                    value={registerName}
                    onChange={(e) => setRegisterName(e.target.value)}
                    placeholder="Contoh: Ibu Rina Susanti"
                    autoComplete="name"
                    className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 text-xs sm:text-sm rounded-xl font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Alamat Email *</label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-500 absolute left-3.5 top-3.5" />
                  <input
                    type="email"
                    required
                    value={registerEmail}
                    onChange={(e) => setRegisterEmail(e.target.value)}
                    placeholder="namaanda@gmail.com"
                    autoComplete="email"
                    className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 text-xs sm:text-sm rounded-xl font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Nomor WhatsApp Aktif</label>
                <div className="relative">
                  <Phone className="w-4 h-4 text-slate-500 absolute left-3.5 top-3.5" />
                  <input
                    type="tel"
                    value={registerPhone}
                    onChange={(e) => setRegisterPhone(e.target.value)}
                    placeholder="081329990699"
                    autoComplete="tel" inputMode="tel"
                    className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 text-xs sm:text-sm rounded-xl font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Buat Kata Sandi *</label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-3.5" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={8}
                    value={registerPassword}
                    onChange={(e) => setRegisterPassword(e.target.value)}
                    placeholder="Minimal 8 karakter"
                    autoComplete="new-password"
                    className="w-full pl-10 pr-10 py-2.5 bg-slate-50 border border-slate-200 text-xs sm:text-sm rounded-xl font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                    aria-pressed={showPassword}
                    className="absolute right-3.5 top-3 text-slate-500 hover:text-slate-600 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full bg-emerald-700 hover:bg-emerald-800 text-white font-bold py-3.5 rounded-2xl shadow-lg shadow-emerald-600/30 transition-all cursor-pointer text-xs sm:text-sm flex items-center justify-center gap-2 disabled:opacity-50"
              >
                <span>{loading ? 'Mendaftarkan Akun...' : 'Daftar Akun Baru'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <div className="text-center pt-2">
                <span className="text-xs text-slate-500">Sudah punya akun? </span>
                <button
                  type="button"
                  onClick={() => setActiveTab('login')}
                  className="text-xs text-emerald-700 font-bold hover:underline cursor-pointer"
                >
                  Masuk di Sini
                </button>
              </div>
            </form>
          )}

          {/* Privacy Note */}
          <div className="pt-2 text-center text-[10px] text-slate-500 flex items-center justify-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
            <span>Data Anda disimpan aman untuk kemudahan belanja sayur di Wangon.</span>
          </div>

        </div>
      </div>

      {/* Google Login / Register Modal */}
      <GoogleAuthModal
        isOpen={isGoogleModalOpen}
        onClose={() => setIsGoogleModalOpen(false)}
        onSuccess={handleGoogleSuccess}
      />
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={
      <div className="min-h-[80vh] flex items-center justify-center text-slate-500 font-semibold">
        Memuat Halaman Masuk...
      </div>
    }>
      <LoginContent />
    </Suspense>
  );
}
