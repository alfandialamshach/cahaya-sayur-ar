'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Mail, ArrowLeft } from 'lucide-react';
import { requestPasswordReset } from '@/src/services/api';
import { useToastStore } from '@/src/store/toastStore';

export default function ForgotPasswordPage() {
  const showToast = useToastStore((state) => state.showToast);
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [doneMessage, setDoneMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      setDoneMessage(await requestPasswordReset(email.trim()));
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal meminta tautan reset', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[75vh] flex items-center justify-center p-4 bg-slate-50">
      <div className="bg-white rounded-2xl p-6 sm:p-8 max-w-md w-full border border-slate-200 space-y-5">
        <div className="space-y-1.5">
          <h1 className="text-xl font-bold text-slate-900">Lupa kata sandi</h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            Masukkan email akun Anda. Kami kirim tautan untuk membuat kata sandi baru.
          </p>
        </div>

        {doneMessage ? (
          <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm rounded-xl p-4 leading-relaxed">
            {doneMessage}
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="forgot-email" className="block text-xs font-bold text-slate-700 mb-1.5">
                Email
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-500 absolute left-3.5 top-3.5" />
                <input
                  id="forgot-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@email.com"
                  className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 text-sm rounded-xl font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full bg-emerald-700 hover:bg-emerald-800 text-white font-bold py-3 rounded-xl transition-colors cursor-pointer text-sm disabled:opacity-50"
            >
              {loading ? 'Mengirim...' : 'Kirim tautan reset'}
            </button>
          </form>
        )}

        <Link
          href="/login"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 hover:underline"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Kembali ke halaman masuk</span>
        </Link>
      </div>
    </div>
  );
}
