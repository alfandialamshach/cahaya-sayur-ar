'use client';

import Image from 'next/image';
import { Printer, X, PhoneCall, FileText, Download } from 'lucide-react';
import type { HajatanInvoiceData } from '@/src/types/invoice';
import { storeWhatsappUrl } from '@/src/utils/contact';

export type { HajatanInvoiceData };

interface HajatanInvoiceModalProps {
  isOpen: boolean;
  onClose: () => void;
  data: HajatanInvoiceData | null;
}

export default function HajatanInvoiceModal({ isOpen, onClose, data }: HajatanInvoiceModalProps) {
  if (!isOpen || !data) return null;

  const handlePrint = () => {
    window.print();
  };

  const constructWaText = () => {
    return (
      `Halo Admin Cahaya Sayur AR! Saya menyampaikan pengajuan *NOTA REQUEST PESANAN HAJATAN / BORONGAN*:\n\n` +
      `========================================\n` +
      `📄 *NOTA REQUEST PESANAN HAJATAN*\n` +
      `========================================\n` +
      `*No. Referensi Nota:* ${data.requestId}\n` +
      `*Tanggal Pengajuan:* ${data.date}\n\n` +
      `👤 *DATA PEMESAN:*\n` +
      `• Nama: ${data.fullName}\n` +
      `• No. WA: ${data.whatsapp}\n` +
      (data.address ? `• Alamat: ${data.address}\n` : '') +
      `\n🎉 *DETAIL ACARA:*\n` +
      `• Jenis Acara: ${data.eventType}\n` +
      `• Waktu Kirim: ${data.eventDate} (Jam ${data.eventTime} WIB)\n` +
      (data.budget ? `• Estimasi Budget: ${data.budget}\n` : '') +
      `\n📋 *DAFTAR REQUEST SAYUR & BUMBU:*\n` +
      `${data.requestDetails}\n` +
      (data.notes ? `\n📌 *Catatan Khusus:*\n${data.notes}\n` : '') +
      `========================================\n\n` +
      `Mohon diproses nota pengajuan ini & dikonfirmasi penawaran harganya. Terima kasih!`
    );
  };

  const waUrl = storeWhatsappUrl(constructWaText());

  // Parse request text into lines for nice table rendering
  const requestLines = data.requestDetails
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
      {/* Modal Container */}
      <div className="bg-white rounded-3xl max-w-2xl w-full shadow-2xl overflow-hidden border border-slate-200 my-auto animate-in fade-in zoom-in duration-200">
        {/* Action Header Bar (Hidden during print) */}
        <div className="print:hidden bg-slate-900 text-white px-6 py-4 flex items-center justify-between border-b border-slate-800">
          <div className="flex items-center gap-2 font-bold text-sm">
            <FileText className="w-5 h-5 text-amber-400" />
            <span>Nota Request Pesanan Borongan Hajatan</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handlePrint}
              className="bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold px-3.5 py-2 rounded-xl shadow-md transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>Cetak / Download PDF</span>
            </button>
            <button
              onClick={onClose}
              className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-xl transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* PRINTABLE AREA */}
        <div className="p-6 sm:p-10 bg-white text-slate-900 space-y-6 text-xs leading-relaxed" id="printable-invoice">
          {/* Header Brand */}
          <div className="flex flex-col sm:flex-row justify-between items-start border-b-2 border-emerald-700 pb-5 gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <Image
                  src="/logo.png"
                  alt="Cahaya Sayur AR"
                  width={140}
                  height={45}
                  className="h-10 w-auto object-contain"
                />
              </div>
              <p className="text-[11px] text-slate-500 font-medium">
                Pasokan Sayuran Segar &amp; Bumbu Dapur Borongan Hajatan
              </p>
              <p className="text-[10px] text-slate-500">
                Kalipetung, Klapagading, Kec. Wangon, Kab. Banyumas &bull; WA: 0813-2999-0699
              </p>
            </div>

            <div className="text-right sm:text-right space-y-1 self-stretch sm:self-auto bg-amber-50 p-3 rounded-2xl border border-amber-200">
              <div className="text-xs font-black text-amber-900 uppercase tracking-wider">NOTA REQUEST HAJATAN</div>
              <div className="text-sm font-extrabold font-mono text-slate-900">{data.requestId}</div>
              <div className="text-[10px] text-slate-500 font-medium">{data.date}</div>
            </div>
          </div>

          {/* Customer & Event Details */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-50 p-4 rounded-2xl border border-slate-200">
            <div className="space-y-1">
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-800">
                Data Pemesan / Penanggung Jawab:
              </span>
              <div className="font-extrabold text-sm text-slate-900">{data.fullName}</div>
              <div className="text-slate-600 font-medium">WhatsApp: {data.whatsapp}</div>
              {data.address && <div className="text-slate-600 font-medium">Alamat: {data.address}</div>}
            </div>

            <div className="space-y-1 border-t sm:border-t-0 sm:border-l border-slate-200 pt-2 sm:pt-0 sm:pl-4">
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-800">
                Detail Acara &amp; Pengiriman:
              </span>
              <div className="font-semibold text-slate-800">
                Jenis Acara: <strong>{data.eventType}</strong>
              </div>
              <div className="font-semibold text-slate-800">
                Tanggal Kirim: <strong>{data.eventDate}</strong> (Jam {data.eventTime} WIB)
              </div>
              {data.budget && (
                <div className="font-semibold text-slate-800">
                  Estimasi Budget: <strong>{data.budget}</strong>
                </div>
              )}
            </div>
          </div>

          {/* Requested Items Table */}
          <div className="space-y-2">
            <div className="font-extrabold text-slate-900 text-xs flex items-center gap-1.5 uppercase tracking-wider text-emerald-800">
              <FileText className="w-4 h-4 text-emerald-600" />
              <span>Daftar Sayuran, Bumbu &amp; Kebutuhan yang Di-request:</span>
            </div>

            <div className="border border-slate-200 rounded-2xl overflow-hidden bg-slate-50/50">
              <table className="w-full border-collapse">
                <thead>
                  <tr className="bg-emerald-900 text-white text-[11px] font-bold">
                    <th className="py-2.5 px-3 text-left w-12">No</th>
                    <th className="py-2.5 px-3 text-left">Rincian Request Produk &amp; Jumlah Kiloan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-xs">
                  {requestLines.map((line, idx) => (
                    <tr key={idx} className="bg-white">
                      <td className="py-2.5 px-3 font-bold text-slate-500 text-center">{idx + 1}</td>
                      <td className="py-2.5 px-3 font-semibold text-slate-900 font-mono leading-relaxed">{line}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Special Notes if any */}
          {data.notes && (
            <div className="bg-amber-50 p-3 rounded-2xl border border-amber-200 text-xs text-amber-900 space-y-0.5">
              <div className="font-bold">Catatan Khusus Pemesan:</div>
              <div className="italic font-medium">&quot;{data.notes}&quot;</div>
            </div>
          )}

          {/* Info Banner */}
          <div className="bg-emerald-50 p-3 rounded-2xl border border-emerald-200 text-[11px] text-emerald-900 leading-relaxed font-medium">
            ℹ️ <strong>Informasi Penawaran:</strong> Dokumen ini adalah Nota Pengajuan Request Hajatan / Borongan Cahaya
            Sayur AR. Total rincian biaya final akan dikonfirmasi oleh Admin via WhatsApp.
          </div>

          {/* Footer Stamps & Signature */}
          <div className="pt-6 border-t border-slate-200 flex justify-between items-end text-[11px] text-slate-500">
            <div className="space-y-1">
              <p className="font-bold text-emerald-800">Cahaya Sayur AR Wangon</p>
              <p className="text-[10px]">Penyedia Sayuran Segar &amp; Bumbu Dapur Hajatan.</p>
              <p className="text-[10px]">Timbangan Akurat &amp; Dipilah Fresh.</p>
            </div>

            <div className="flex gap-12">
              <div className="text-center space-y-8">
                <p className="font-bold text-slate-700">Pemesan / Penanggung Jawab,</p>
                <div className="border-b border-slate-400 w-28 mx-auto" />
                <p className="text-[10px] font-semibold text-slate-600">{data.fullName}</p>
              </div>

              <div className="text-center space-y-8 pr-2">
                <p className="font-bold text-slate-700">Penyedia Sayur,</p>
                <div className="border-b border-slate-400 w-28 mx-auto" />
                <p className="text-[10px] font-semibold text-slate-600">Cahaya Sayur AR</p>
              </div>
            </div>
          </div>
        </div>

        {/* Action Footer Bar (Visible on screen, hidden during print) */}
        <div className="print:hidden bg-slate-50 p-4 sm:p-5 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3">
          <a
            href={waUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full sm:w-auto flex-1 bg-emerald-700 hover:bg-emerald-800 text-white font-extrabold py-3.5 px-6 rounded-2xl shadow-lg shadow-emerald-600/30 text-xs sm:text-sm transition-all flex items-center justify-center gap-2 cursor-pointer"
          >
            <PhoneCall className="w-4 h-4" />
            <span>Kirim Nota Request Ini ke WhatsApp CS</span>
          </a>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <button
              onClick={handlePrint}
              className="bg-slate-900 hover:bg-slate-800 text-amber-300 font-extrabold text-xs py-3.5 px-5 rounded-2xl transition-colors shrink-0 cursor-pointer flex items-center gap-1.5"
            >
              <Download className="w-4 h-4 text-amber-400" />
              <span>Download PDF / Cetak</span>
            </button>
            <button
              onClick={onClose}
              className="bg-slate-200 hover:bg-slate-300 text-slate-700 font-extrabold text-xs py-3.5 px-4 rounded-2xl transition-colors shrink-0 cursor-pointer"
            >
              Tutup
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
