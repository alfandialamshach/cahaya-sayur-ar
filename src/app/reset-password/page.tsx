'use client';

import { useState, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Lock } from 'lucide-react';
import { resetPassword } from '@/src/services/api';
import { useToastStore } from '@/src/store/toastStore';

function ResetPasswordContent() {
  const router = useRouter();
  const token = useSearchParams().get('token') || '';
  const showToast = useToastStore((state) => state.showToast);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 8) {
      showToast('Kata sandi minimal 8 karakter.', 'warning');
      return;
    }
    if (password !== confirm) {
      showToast('Konfirmasi kata sandi tidak sama.', 'warning');
      return;
    }
    setLoading(true);
    try {
      await resetPassword(token, password);
      showToast('Kata sandi berhasil diubah. Silakan masuk.', 'success');
      router.push('/login');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal mengatur ulang kata sandi', 'error');
    } finally {
      setLoading(false);
    }
  };

  const inputClass =
    'w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 text-sm rounded-xl font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500';

  return (
    <div className="min-h-[75vh] flex items-center justify-center p-4 bg-slate-50">
      <div className="bg-white rounded-2xl p-6 sm:p-8 max-w-md w-full border border-slate-200 space-y-5">
        <div className="space-y-1.5">
          <h1 className="text-xl font-bold text-slate-900">Buat kata sandi baru</h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            Minimal 8 karakter. Semua perangkat akan keluar dari akun Anda.
          </p>
        </div>

        {!token ? (
          <div className="bg-amber-50 border border-amber-200 text-amber-900 text-sm rounded-xl p-4 leading-relaxed">
            Tautan tidak lengkap.{' '}
            <Link href="/lupa-password" className="font-bold underline">
              Minta tautan baru
            </Link>
            .
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="new-password" className="block text-xs font-bold text-slate-700 mb-1.5">
                Kata sandi baru
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-3.5" />
                <input
                  id="new-password"
                  type="password"
                  required
                  minLength={8}
                  maxLength={72}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className={inputClass}
                />
              </div>
            </div>
            <div>
              <label htmlFor="confirm-password" className="block text-xs font-bold text-slate-700 mb-1.5">
                Ulangi kata sandi baru
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-3.5" />
                <input
                  id="confirm-password"
                  type="password"
                  required
                  maxLength={72}
                  autoComplete="new-password"
                  value={confirm}
                  onChange={(e) => setConfirm(e.target.value)}
                  className={inputClass}
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full bg-emerald-700 hover:bg-emerald-800 text-white font-bold py-3 rounded-xl transition-colors cursor-pointer text-sm disabled:opacity-50"
            >
              {loading ? 'Menyimpan...' : 'Simpan kata sandi baru'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-[75vh] flex items-center justify-center text-slate-500 font-semibold">Memuat...</div>
      }
    >
      <ResetPasswordContent />
    </Suspense>
  );
}
