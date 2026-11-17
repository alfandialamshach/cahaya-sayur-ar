'use client';

import { useState, useEffect, useCallback } from 'react';
import { useToastStore } from '@/src/store/toastStore';
import { RefreshCw, Sparkles, PhoneCall, Send, MessageSquare, Copy, Clock } from 'lucide-react';
import { adminFetchDailySummary, adminSendDailySummaryWA, DailySummaryReport } from '@/src/services/api';
import { formatRupiah } from '@/src/utils/format';

export default function ReportsTab() {
  const showToast = useToastStore((state) => state.showToast);
  // Daily Report & WhatsApp State
  const [dailyReport, setDailyReport] = useState<DailySummaryReport | null>(null);
  const [reportLoading, setReportLoading] = useState(false);
  const [ownerWhatsappInput, setOwnerWhatsappInput] = useState('0813-2999-0699');
  const [sendingWA, setSendingWA] = useState(false);

  const loadDailyReport = useCallback(async (phone?: string) => {
    setReportLoading(true);
    try {
      const data = await adminFetchDailySummary(phone || ownerWhatsappInput);
      if (data) {
        setDailyReport(data);
      }
    } catch (e) {
      console.error('Failed to load daily report:', e);
    } finally {
      setReportLoading(false);
    }
  }, [ownerWhatsappInput]);

  const handleSendReportWA = async () => {
    setSendingWA(true);
    try {
      const res = await adminSendDailySummaryWA(ownerWhatsappInput, dailyReport?.summary.formattedWaMessage);
      if (res.success) {
        showToast(res.message || 'Laporan berhasil dikirim ke WhatsApp pemilik!', 'success');
      } else {
        showToast(res.message || 'Gunakan tautan WhatsApp Web di samping.', 'info');
      }
    } catch {
      showToast('Gagal menghubungi server untuk pengiriman WA.', 'warning');
    } finally {
      setSendingWA(false);
    }
  };

  const handleCopyReportText = () => {
    if (!dailyReport?.messageFormatted) return;
    navigator.clipboard.writeText(dailyReport.messageFormatted);
    showToast('Teks laporan berhasil disalin ke clipboard!', 'success');
  };

  // Muat laporan saat tab dibuka.
  // eslint-disable-next-line react-hooks/set-state-in-effect, react-hooks/exhaustive-deps
  useEffect(() => { void loadDailyReport(); }, []);

  return (
    <div className="space-y-6">
      <div className="bg-slate-800/90 border border-slate-700/80 rounded-3xl p-6 sm:p-8 shadow-xl space-y-6">

        {/* Header */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-slate-700 pb-5">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-emerald-400 bg-emerald-950 px-3 py-1 rounded-full border border-emerald-800 mb-2">
              <Clock className="w-3.5 h-3.5" />
              <span>Otomatisasi Tutup Buku Jam 12 Malam (00:00 WIB)</span>
            </div>
            <h2 className="text-xl font-black text-white flex items-center gap-2">
              <MessageSquare className="w-6 h-6 text-emerald-400" />
              <span>Laporan Rekapitulasi WhatsApp &amp; Tutup Buku</span>
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Rekap penjualan hari itu dikirim otomatis ke WhatsApp pemilik setiap tengah malam (00:00 WIB).
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => loadDailyReport()}
              disabled={reportLoading}
              className="px-4 py-2.5 bg-slate-700 hover:bg-slate-600 text-slate-200 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${reportLoading ? 'animate-spin' : ''}`} />
              <span>Perbarui Data</span>
            </button>
          </div>
        </div>

        {/* Metrics Overview Grid */}
        {dailyReport && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="bg-slate-900/80 p-4 rounded-2xl border border-slate-700 space-y-1">
              <div className="text-[11px] text-slate-400 font-bold uppercase">Omset Hari Ini</div>
              <div className="text-xl sm:text-2xl font-black text-amber-300">
                {formatRupiah(dailyReport.summary.totalRevenue)}
              </div>
              <div className="text-[10px] text-emerald-400 font-medium">
                {dailyReport.summary.date}
              </div>
            </div>

            <div className="bg-slate-900/80 p-4 rounded-2xl border border-slate-700 space-y-1">
              <div className="text-[11px] text-slate-400 font-bold uppercase">Total Pesanan</div>
              <div className="text-xl sm:text-2xl font-black text-white">
                {dailyReport.summary.totalOrders + dailyReport.summary.totalHajatan} Transaksi
              </div>
              <div className="text-[10px] text-slate-400">
                {dailyReport.summary.totalOrders} Eceran &bull; {dailyReport.summary.totalHajatan} Hajatan
              </div>
            </div>

            <div className="bg-slate-900/80 p-4 rounded-2xl border border-slate-700 space-y-1">
              <div className="text-[11px] text-slate-400 font-bold uppercase">Metode Pembayaran</div>
              <div className="text-xs text-slate-200 font-semibold space-y-0.5 pt-1">
                <div className="flex justify-between">
                  <span className="text-slate-400">QRIS/Transfer:</span>
                  <span className="text-emerald-400 font-bold">{formatRupiah(dailyReport.summary.digitalPayment)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">COD (Tunai):</span>
                  <span className="text-amber-400 font-bold">{formatRupiah(dailyReport.summary.cashPayment)}</span>
                </div>
              </div>
            </div>

            <div className="bg-slate-900/80 p-4 rounded-2xl border border-slate-700 space-y-1">
              <div className="text-[11px] text-slate-400 font-bold uppercase">Pesanan Belum Selesai</div>
              <div className="text-base font-black text-emerald-400">
                {/* Server hanya mengirim 8 pesanan aktif terlama */}
                {dailyReport.summary.tomorrowDeliveries?.length || 0}
                {(dailyReport.summary.tomorrowDeliveries?.length || 0) >= 8 ? '+' : ''} Pesanan Aktif
              </div>
              <div className="text-[10px] text-rose-400">
                {dailyReport.summary.lowStockProducts?.length || 0} Komoditas Stok Menipis
              </div>
            </div>
          </div>
        )}

        {/* Target Phone Input & Action Controls */}
        <div className="bg-slate-900/90 rounded-2xl p-5 border border-slate-700 space-y-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="space-y-1 flex-1">
              <label className="text-xs font-bold text-slate-300 flex items-center gap-1.5 uppercase tracking-wide">
                <PhoneCall className="w-4 h-4 text-emerald-400" />
                <span>Nomor WhatsApp Pemilik Toko Penerima Rekap:</span>
              </label>
              <div className="flex items-center gap-3">
                <input
                  type="text"
                  value={ownerWhatsappInput}
                  onChange={(e) => setOwnerWhatsappInput(e.target.value)}
                  placeholder="Contoh: 0813-2999-0699"
                  className="max-w-xs w-full bg-slate-950 border border-slate-700 text-white rounded-xl px-4 py-2.5 text-sm font-mono font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
                <span className="text-[11px] text-slate-400">
                  Tersimpan untuk jadwal 00:00 WIB
                </span>
              </div>
            </div>

            {/* Actions */}
            <div className="flex items-center gap-2 flex-wrap">
              <button
                onClick={handleSendReportWA}
                disabled={sendingWA}
                className="px-4 py-2.5 bg-emerald-700 hover:bg-emerald-500 text-white text-xs font-black rounded-xl shadow-lg transition-all flex items-center gap-2 cursor-pointer disabled:bg-slate-700"
              >
                <Send className="w-4 h-4" />
                <span>{sendingWA ? 'Mengirim...' : 'Kirim via Server (Auto)'}</span>
              </button>

              {dailyReport?.whatsAppWebUrl && (
                <a
                  href={dailyReport.whatsAppWebUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-4 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-black rounded-xl shadow-lg transition-all flex items-center gap-2 cursor-pointer"
                >
                  <PhoneCall className="w-4 h-4" />
                  <span>Buka &amp; Kirim di WhatsApp Web / HP (1-Klik)</span>
                </a>
              )}

              <button
                onClick={handleCopyReportText}
                className="px-3.5 py-2.5 bg-slate-700 hover:bg-slate-600 text-slate-200 text-xs font-bold rounded-xl transition-all flex items-center gap-1.5 cursor-pointer"
              >
                <Copy className="w-4 h-4" />
                <span>Salin Teks</span>
              </button>
            </div>
          </div>
        </div>

        {/* WhatsApp Preview Card */}
        <div className="space-y-2">
          <label className="text-xs font-bold text-slate-400 uppercase tracking-wide flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            <span>Pratinjau Pesan WhatsApp Otomatis:</span>
          </label>

          <div className="bg-slate-950 p-5 rounded-2xl border border-slate-800 font-mono text-xs leading-relaxed text-emerald-300 whitespace-pre-wrap max-h-96 overflow-y-auto selection:bg-emerald-800">
            {dailyReport?.messageFormatted || 'Memuat pratinjau rekapitulasi harian...'}
          </div>
        </div>

      </div>
    </div>
  );
}
