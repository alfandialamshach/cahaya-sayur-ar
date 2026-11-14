'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useToastStore } from '@/src/store/toastStore';
import { ShieldCheck, Lock, Check, ArrowLeft, Key, PhoneCall, Users } from 'lucide-react';
import { useCustomerAuthStore } from '@/src/store/customerAuthStore';
import { adminRequestPhoneOTP, adminVerifyPhoneOTP } from '@/src/services/api';

export default function AdminLogin({ onAuthenticated }: { onAuthenticated: () => void }) {
  const showToast = useToastStore((state) => state.showToast);
  const { customer, logout: logoutCustomer } = useCustomerAuthStore();
  const [loginStep, setLoginStep] = useState<'credentials' | 'otp'>('credentials');
  const [identityInput, setIdentityInput] = useState('');
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState(false);
  const [otpInput, setOtpInput] = useState('');
  const [otpLoading, setOtpLoading] = useState(false);
  const [otpCountdown, setOtpCountdown] = useState(300);

  // OTP Countdown timer
  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (loginStep === 'otp' && otpCountdown > 0) {
      timer = setInterval(() => setOtpCountdown((c) => c - 1), 1000);
    }
    return () => clearInterval(timer);
  }, [loginStep, otpCountdown]);

  // STEP 1: Request OTP
  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!identityInput.trim()) {
      showToast('Mohon masukkan Nomor HP / WA Admin!', 'warning');
      return;
    }

    setPinError(false);
    setOtpLoading(true);

    try {
      const res = await adminRequestPhoneOTP(identityInput.trim(), pinInput.trim());
      setLoginStep('otp');
      setOtpCountdown(300);
      showToast(res.message, 'success');
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Gagal meminta OTP';
      setPinError(/PIN/i.test(message));
      showToast(message, 'error');
    } finally {
      setOtpLoading(false);
    }
  };

  // STEP 2: Verify OTP
  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!otpInput.trim() || otpInput.trim().length < 6) {
      showToast('Masukkan kode OTP 6-digit!', 'warning');
      return;
    }

    setOtpLoading(true);

    try {
      await adminVerifyPhoneOTP(identityInput.trim(), otpInput.trim());
      onAuthenticated();
      showToast('Verifikasi berhasil! Selamat datang Admin.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal memverifikasi OTP', 'error');
    } finally {
      setOtpLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
      <div className="bg-slate-800 border border-slate-700 rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-2xl space-y-6">

        <div className="text-center space-y-3">
          <div className="w-16 h-16 bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 rounded-2xl flex items-center justify-center mx-auto shadow-lg">
            <ShieldCheck className="w-9 h-9" />
          </div>
          <h1 className="text-2xl font-black text-white">Admin Panel Cahaya Sayur</h1>
          <p className="text-slate-400 text-xs leading-relaxed">
            Verifikasi 2-Langkah: Keamanan Tingkat Tinggi dengan Nomor HP / WA &amp; OTP 6-Digit.
          </p>
        </div>

        {customer && (
          <div className="bg-amber-950/60 border border-amber-800/80 rounded-2xl p-4 text-xs text-amber-200 space-y-2.5">
            <div className="flex items-center gap-2 font-bold text-amber-300">
              <Users className="w-4 h-4 shrink-0 text-amber-400" />
              <span>Sesi Akun Pembeli Aktif</span>
              <span className="ml-auto px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-amber-500/20 text-amber-300 border border-amber-500/40">
                Role: Customer
              </span>
            </div>
            <p className="leading-relaxed">
              Anda saat ini masuk sebagai <strong>{customer.fullName}</strong> ({customer.email || customer.phone || 'Akun Pembeli'}).
            </p>
            <p className="text-[11px] text-amber-300/80">
              Halaman ini adalah <strong>Area Khusus Pengelola &amp; Admin Toko</strong>. Untuk mengelola produk dan pesanan, silakan verifikasi dengan Nomor HP &amp; PIN Pengelola Toko.
            </p>
            <div className="pt-1 flex items-center justify-between gap-2 border-t border-amber-800/50">
              <Link
                href="/"
                className="inline-flex items-center gap-1.5 text-emerald-400 font-bold hover:underline"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Kembali Belanja</span>
              </Link>
              <button
                type="button"
                onClick={() => logoutCustomer()}
                className="text-amber-400/80 hover:text-amber-300 underline font-medium text-[11px] cursor-pointer"
              >
                Keluar Akun Pembeli
              </button>
            </div>
          </div>
        )}

        {loginStep === 'credentials' ? (
          /* STEP 1: PHONE/WA & PIN INPUT */
          <form onSubmit={handleRequestOtp} className="space-y-4 pt-2">
            <div>
              <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-2">
                Nomor HP / WhatsApp Admin *
              </label>
              <div className="relative">
                <input
                  type="text"
                  required
                  value={identityInput}
                  onChange={(e) => setIdentityInput(e.target.value)}
                  placeholder="Masukkan Nomor HP / WhatsApp Terdaftar"
                  className="w-full bg-slate-900 border border-slate-700 text-white rounded-xl pl-10 pr-4 py-3 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
                <PhoneCall className="w-4 h-4 text-emerald-400 absolute left-3.5 top-3.5" />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-2">
                PIN Keamanan *
              </label>
              <div className="relative">
                <input
                  type="password"
                  required
                  value={pinInput}
                  onChange={(e) => setPinInput(e.target.value)}
                  placeholder="Masukkan PIN Keamanan Petugas"
                  className={`w-full bg-slate-900 border text-white text-center text-lg tracking-widest font-mono rounded-xl px-4 py-3 focus:outline-none focus:ring-2 ${
                    pinError ? 'border-rose-500 focus:ring-rose-500' : 'border-slate-700 focus:ring-emerald-500'
                  }`}
                />
                <Lock className="w-5 h-5 text-slate-500 absolute left-3 top-3.5" />
              </div>
              {pinError && <p className="text-rose-400 text-xs mt-1 font-semibold text-center">PIN keamanan tidak valid. Silakan hubungi koordinator toko.</p>}
            </div>

            <button
              type="submit"
              disabled={otpLoading}
              className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold py-3.5 rounded-xl shadow-lg shadow-emerald-600/30 transition-all cursor-pointer flex items-center justify-center gap-2 text-sm disabled:bg-slate-700"
            >
              <Key className="w-4 h-4" />
              <span>{otpLoading ? 'Mengirim Kode OTP...' : 'Minta Kode OTP WA / HP ➔'}</span>
            </button>
          </form>
        ) : (
          /* STEP 2: ENTER OTP CODE */
          <form onSubmit={handleVerifyOtp} className="space-y-4 pt-2 animate-in fade-in duration-200">
            <div className="bg-emerald-950/60 border border-emerald-800/80 rounded-2xl p-4 text-center space-y-1">
              <div className="text-xs text-emerald-300 font-medium">Kode OTP dikirimkan ke Nomor HP / WA:</div>
              <div className="text-sm font-bold text-white font-mono">{identityInput}</div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-2 text-center">
                Masukkan Kode OTP 6-Digit
              </label>
              <input
                type="text"
                maxLength={6}
                value={otpInput}
                onChange={(e) => setOtpInput(e.target.value)}
                placeholder="123456"
                className="w-full bg-slate-900 border border-emerald-500/50 text-emerald-400 text-center text-2xl font-mono tracking-widest font-black rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                autoFocus
              />
              <div className="flex items-center justify-between text-xs text-slate-400 mt-2 font-medium">
                <span>Masa Berlaku: <strong className="text-amber-400 font-mono">{Math.floor(otpCountdown / 60)}:{(otpCountdown % 60).toString().padStart(2, '0')}</strong></span>
                <button
                  type="button"
                  onClick={handleRequestOtp}
                  className="text-emerald-400 font-bold hover:underline cursor-pointer"
                >
                  Kirim Ulang OTP
                </button>
              </div>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setLoginStep('credentials')}
                className="w-1/3 bg-slate-700 hover:bg-slate-600 text-slate-200 font-bold py-3 rounded-xl text-xs transition-colors cursor-pointer"
              >
                Kembali
              </button>
              <button
                type="submit"
                disabled={otpLoading}
                className="w-2/3 bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold py-3 rounded-xl shadow-lg shadow-emerald-600/30 transition-all cursor-pointer flex items-center justify-center gap-2 text-sm disabled:bg-slate-700"
              >
                <Check className="w-4 h-4" />
                <span>{otpLoading ? 'Memeriksa...' : 'Verifikasi OTP'}</span>
              </button>
            </div>
          </form>
        )}

        <div className="text-center pt-2 border-t border-slate-700/60">
          <Link href="/" className="text-xs font-bold text-emerald-400 hover:underline inline-flex items-center gap-1">
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Kembali ke Halaman Toko</span>
          </Link>
        </div>

      </div>
    </div>
  );
}
