'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useToastStore } from '@/src/store/toastStore';
import { ShieldCheck, Lock, ArrowLeft, Key, User, Users } from 'lucide-react';
import { useCustomerAuthStore } from '@/src/store/customerAuthStore';
import { authLoginCustomer, logoutSession } from '@/src/services/api';

export default function AdminLogin({ onAuthenticated }: { onAuthenticated: () => void }) {
  const showToast = useToastStore((state) => state.showToast);
  const { customer, logout: logoutCustomer } = useCustomerAuthStore();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const { user } = await authLoginCustomer(username.trim(), password, code.trim() || undefined);
      if (user.role !== 'admin') {
        // Akun pembeli tidak boleh membuka panel: cabut sesi yang baru terbuat.
        await logoutSession();
        showToast('Akun ini bukan akun admin.', 'error');
        return;
      }
      onAuthenticated();
      showToast('Selamat datang, Admin.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal masuk', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
      <div className="bg-slate-800 border border-slate-700 rounded-2xl p-6 sm:p-8 max-w-md w-full space-y-6">
        <div className="text-center space-y-3">
          <div className="w-16 h-16 bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 rounded-2xl flex items-center justify-center mx-auto">
            <ShieldCheck className="w-9 h-9" />
          </div>
          <h1 className="text-2xl font-bold text-white">Admin Panel Cahaya Sayur</h1>
          <p className="text-slate-400 text-xs leading-relaxed">Masuk dengan username dan kata sandi admin.</p>
        </div>

        {customer && (
          <div className="bg-amber-950/60 border border-amber-800/80 rounded-2xl p-4 text-xs text-amber-200 space-y-2.5">
            <div className="flex items-center gap-2 font-bold text-amber-300">
              <Users className="w-4 h-4 shrink-0 text-amber-400" />
              <span>Sesi Akun Pembeli Aktif</span>
            </div>
            <p className="leading-relaxed">
              Anda saat ini masuk sebagai <strong>{customer.fullName}</strong> (
              {customer.email || customer.phone || 'Akun Pembeli'}). Halaman ini khusus pengelola toko; masuk dengan
              akun admin untuk mengelola produk dan pesanan.
            </p>
            <div className="pt-1 flex items-center justify-between gap-2 border-t border-amber-800/50">
              <Link href="/" className="inline-flex items-center gap-1.5 text-emerald-400 font-bold hover:underline">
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

        <form onSubmit={handleLogin} className="space-y-4 pt-2">
          <div>
            <label
              htmlFor="admin-username"
              className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-2"
            >
              Username
            </label>
            <div className="relative">
              <input
                id="admin-username"
                type="text"
                required
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700 text-white rounded-xl pl-10 pr-4 py-3 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
              <User className="w-4 h-4 text-emerald-400 absolute left-3.5 top-3.5" />
            </div>
          </div>

          <div>
            <label
              htmlFor="admin-password"
              className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-2"
            >
              Kata sandi
            </label>
            <div className="relative">
              <input
                id="admin-password"
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700 text-white rounded-xl pl-10 pr-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
              <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-3.5" />
            </div>
          </div>

          <div>
            <label
              htmlFor="admin-code"
              className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-2"
            >
              Kode autentikator{' '}
              <span className="normal-case font-normal text-slate-500">(6 digit, bila diaktifkan)</span>
            </label>
            <input
              id="admin-code"
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              maxLength={6}
              autoComplete="one-time-code"
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
              placeholder="123456"
              className="w-full bg-slate-900 border border-slate-700 text-white tracking-[0.4em] text-center font-mono rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full bg-emerald-700 hover:bg-emerald-600 text-white font-bold py-3.5 rounded-xl transition-colors cursor-pointer flex items-center justify-center gap-2 text-sm disabled:bg-slate-700"
          >
            <Key className="w-4 h-4" />
            <span>{loading ? 'Memeriksa...' : 'Masuk'}</span>
          </button>
        </form>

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
