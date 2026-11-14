'use client';

import { useState } from 'react';
import Link from 'next/link';
import { 
  PartyPopper, 
  Truck, 
  ShieldCheck, 
  CheckCircle2, 
  ArrowLeft,
  ChefHat,
  HelpCircle,
  FileText
} from 'lucide-react';
import { useToastStore } from '@/src/store/toastStore';
import Button from '@/src/components/Button';
import HajatanInvoiceModal, { HajatanInvoiceData } from '@/src/components/HajatanInvoiceModal';
import HajatanEstimator from '@/src/components/HajatanEstimator';

import { useOrderStore } from '@/src/store/orderStore';
import { submitHajatanOrderToBackend } from '@/src/services/api';

export default function PesananHajatanPage() {
  const showToast = useToastStore((state) => state.showToast);
  const addHajatanOrder = useOrderStore((state) => state.addHajatanOrder);

  const [fullName, setFullName] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [eventDate, setEventDate] = useState('');
  const [eventTime, setEventTime] = useState('06:00');
  const [eventType, setEventType] = useState('Pernikahan');
  const [budget, setBudget] = useState('');
  const [address, setAddress] = useState('');
  const [requestDetails, setRequestDetails] = useState('');
  const [notes, setNotes] = useState('');

  // Invoice Modal State
  const [isInvoiceOpen, setIsInvoiceOpen] = useState(false);
  const [currentInvoice, setCurrentInvoice] = useState<HajatanInvoiceData | null>(null);

  const handleApplyEstimator = (estimatedBudget: string, detailedList: string) => {
    setBudget(estimatedBudget);
    setRequestDetails(detailedList);
    showToast('Estimasi kebutuhan & budget berhasil dimasukkan ke formulir!', 'success');
  };

  const prepareInvoiceData = (): HajatanInvoiceData | null => {
    if (!fullName || !whatsapp || !eventDate || !requestDetails) {
      showToast('Mohon lengkapi Nama, WhatsApp, Tanggal Acara, dan Detail Request Sayur!', 'warning');
      return null;
    }

    return {
      requestId: '', // diisi server setelah pesanan tersimpan
      date: new Date().toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }),
      fullName,
      whatsapp,
      eventType,
      eventDate,
      eventTime,
      budget,
      address,
      requestDetails,
      notes,
    };
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const data = prepareInvoiceData();
    if (!data) return;

    let saved: HajatanInvoiceData;
    try {
      saved = await submitHajatanOrderToBackend(data);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Pesanan gagal dikirim. Silakan coba lagi.', 'error');
      return;
    }

    setCurrentInvoice(saved);
    addHajatanOrder(saved);
    setIsInvoiceOpen(true);
    showToast(`Nota Request ${saved.requestId} berhasil dibuat! Silakan tinjau & kirim ke WhatsApp.`, 'success');
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-10">
      
      {/* Back Link */}
      <div>
        <Link
          href="/produk"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-emerald-700 mb-4"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Kembali ke Katalog Produk</span>
        </Link>
      </div>

      {/* Hero Header Section */}
      <div className="bg-gradient-to-br from-emerald-900 via-emerald-800 to-teal-950 rounded-3xl p-8 sm:p-12 text-white shadow-2xl relative overflow-hidden">
        <div className="absolute right-0 top-0 -mr-16 -mt-16 w-80 h-80 bg-emerald-500/20 rounded-full blur-3xl pointer-events-none" />
        
        <div className="max-w-3xl space-y-5 relative z-10">
          <div className="inline-flex items-center gap-2 text-xs font-extrabold bg-amber-400 text-slate-950 px-3.5 py-1.5 rounded-full shadow-md">
            <PartyPopper className="w-4 h-4" />
            <span>LAYANAN BORONGAN HAJATAN &amp; SYUKURAN</span>
          </div>

          <h1 className="text-3xl sm:text-5xl font-black tracking-tight leading-tight">
            Pesan Sayur Segar Porsi Besar Bebas Request Sesuai Kebutuhan Acara Anda
          </h1>

          <p className="text-emerald-100 text-sm sm:text-base leading-relaxed">
            Menyediakan pasokan sayuran segar, bumbu dapur, dan bahan olahan porsi borongan untuk Pernikahan, Khitanan, Syukuran, Catering, maupun Restoran di wilayah Wangon &amp; sekitarnya. Disediakan dari penyuplai, pasar, &amp; petani lokal dengan harga terjangkau!
          </p>

          <div className="pt-2 flex flex-wrap gap-4 text-xs font-bold text-emerald-200">
            <div className="flex items-center gap-2 bg-white/10 px-3 py-1.5 rounded-xl backdrop-blur-sm border border-white/10">
              <Truck className="w-4 h-4 text-amber-300" />
              <span>Bisa Antar Subuh Jam 05:00 WIB</span>
            </div>
            <div className="flex items-center gap-2 bg-white/10 px-3 py-1.5 rounded-xl backdrop-blur-sm border border-white/10">
              <ShieldCheck className="w-4 h-4 text-amber-300" />
              <span>Sayur Dipilah Fresh</span>
            </div>
            <div className="flex items-center gap-2 bg-white/10 px-3 py-1.5 rounded-xl backdrop-blur-sm border border-white/10">
              <ChefHat className="w-4 h-4 text-amber-300" />
              <span>Harga Borongan Khusus</span>
            </div>
          </div>
        </div>
      </div>

      {/* Smart Hajatan Bulk-Order Estimator */}
      <HajatanEstimator onApply={handleApplyEstimator} />

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        
        {/* Left Column: Hajatan Request Form */}
        <div className="lg:col-span-8 space-y-8">
          
          <div className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200 shadow-sm space-y-6">
            <div className="border-b border-slate-100 pb-4">
              <h2 className="font-black text-slate-900 text-xl flex items-center gap-2">
                <FileText className="w-6 h-6 text-emerald-700" />
                <span>Formulir Request Pesanan Hajatan</span>
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                Tuliskan daftar sayuran &amp; bumbu dapur yang Anda inginkan. Setelah mengisi formulir, sistem akan membuatkan Nota Request resmi yang dapat diulas, dicetak/PDF, dan dikirimkan ke WhatsApp CS Cahaya Sayur AR.
              </p>
            </div>

            <form onSubmit={handleFormSubmit} className="space-y-5">
              
              {/* Row 1: Name & Whatsapp */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700">Nama Lengkap Pemesan *</label>
                  <input
                    type="text"
                    required
                    placeholder="Contoh: Ibu Hj. Siti Aminah"
                    autoComplete="name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 text-sm rounded-xl font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700">Nomor WhatsApp Aktif *</label>
                  <input
                    type="tel"
                    required
                    placeholder="Contoh: 081329990699"
                    autoComplete="tel" inputMode="tel"
                    value={whatsapp}
                    onChange={(e) => setWhatsapp(e.target.value)}
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 text-sm rounded-xl font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>

              {/* Row 2: Event Type */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700">Jenis Acara *</label>
                <select
                  aria-label="Jenis acara"
                  value={eventType}
                  onChange={(e) => setEventType(e.target.value)}
                  className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 text-sm rounded-xl font-semibold text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
                >
                  <option value="Pernikahan / Resepsi">Pernikahan / Resepsi</option>
                  <option value="Syukuran / Selamatan">Syukuran / Selamatan</option>
                  <option value="Khitanan / Sunatan">Khitanan / Sunatan</option>
                  <option value="Aqiqah">Aqiqah</option>
                  <option value="Catering / Konsumsi Usaha">Catering / Usaha Restoran</option>
                  <option value="Pengajian / Acara Komunitas">Pengajian / Acara Komunitas</option>
                  <option value="Lainnya">Lainnya</option>
                </select>
              </div>

              {/* Row 3: Event Date & Time */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700">Tanggal Pengiriman / Acara *</label>
                  <input
                    type="date"
                    aria-label="Tanggal pengiriman atau acara"
                    required
                    value={eventDate}
                    onChange={(e) => setEventDate(e.target.value)}
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 text-sm rounded-xl font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700">Jam Pengiriman yang Diinginkan</label>
                  <input
                    type="time"
                    aria-label="Jam pengiriman yang diinginkan"
                    value={eventTime}
                    onChange={(e) => setEventTime(e.target.value)}
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 text-sm rounded-xl font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
                  />
                </div>
              </div>

              {/* Row 4: Budget & Address */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700">Estimasi Budget (Opsional)</label>
                  <input
                    type="text"
                    placeholder="Contoh: Rp 1.500.000"
                    value={budget}
                    onChange={(e) => setBudget(e.target.value)}
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 text-sm rounded-xl font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700">Alamat Lengkap Pengiriman</label>
                  <input
                    type="text"
                    placeholder="Contoh: Desa Klapagading RT 02/03, Kec. Wangon"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 text-sm rounded-xl font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>

              {/* Request Details Textarea */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-bold text-slate-700">
                    Daftar Sayur, Bumbu, &amp; Jumlah yang Diinginkan *
                  </label>
                  <span className="text-[10px] text-emerald-700 font-bold">Bebas Request Apapun!</span>
                </div>
                <textarea
                  required
                  rows={6}
                  placeholder={`Tuliskan jenis sayur dan jumlah kiloan yang dibutuhkan, contoh:\n• Wortel: 15 kg\n• Kentang: 15 kg\n• Cabai Merah Keriting: 10 kg\n• Bawang Merah: 10 kg\n• Bawang Putih: 8 kg\n• Tomat Segar: 10 kg`}
                  value={requestDetails}
                  onChange={(e) => setRequestDetails(e.target.value)}
                  className="w-full px-4 py-3 bg-slate-50 border border-slate-200 text-sm rounded-xl font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500 leading-relaxed font-mono"
                />
              </div>

              {/* Special Notes */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700">Catatan Khusus (Opsional)</label>
                <input
                  type="text"
                  placeholder="Contoh: Tolong dikemas per 5kg dalam karung/kantong rapi, kirim sebelum jam 6 subuh"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 text-sm rounded-xl font-medium text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              {/* Submit Button to Open Nota */}
              <div className="pt-3">
                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  fullWidth
                  className="bg-emerald-700 hover:bg-emerald-800 text-white font-extrabold text-base py-4 rounded-2xl shadow-xl shadow-emerald-600/30 flex items-center justify-center gap-2"
                >
                  <FileText className="w-5 h-5" />
                  <span>Lihat &amp; Buat Nota Request Hajatan ➔</span>
                </Button>
              </div>

            </form>
          </div>

        </div>

        {/* Right Column: Why Choose Us & FAQ */}
        <div className="lg:col-span-4 space-y-6">
          
          {/* Guarantee Card */}
          <div className="bg-emerald-950 text-white rounded-3xl p-6 sm:p-8 space-y-5 border border-emerald-800 shadow-xl">
            <h3 className="font-extrabold text-lg text-emerald-300 flex items-center gap-2 border-b border-emerald-800/80 pb-3">
              <ShieldCheck className="w-5 h-5 text-emerald-400" />
              <span>Keunggulan Layanan Hajatan</span>
            </h3>

            <ul className="space-y-3.5 text-xs text-emerald-100">
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <span><strong>Harga Hemat Borongan:</strong> Lebih murah dibanding beli eceran pasar.</span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <span><strong>Segar &amp; Kualitas Bagus:</strong> Sayur disortir dari penyuplai &amp; pasar harian.</span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <span><strong>Timbangan Pas &amp; Jujur:</strong> Ditimbang presisi tanpa manipulasi.</span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <span><strong>Pengiriman Tepat Waktu:</strong> Tim kurir khusus kirim pagi subuh.</span>
              </li>
              <li className="flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <span><strong>Bebas Request Apapun:</strong> Cari jenis sayur/bumbu langka? Kami siap sediakan!</span>
              </li>
            </ul>
          </div>

          {/* FAQ Card */}
          <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-4">
            <h3 className="font-extrabold text-slate-900 text-base flex items-center gap-2 border-b border-slate-100 pb-3">
              <HelpCircle className="w-5 h-5 text-emerald-700" />
              <span>Tanya Jawab (FAQ)</span>
            </h3>

            <div className="space-y-4 text-xs text-slate-600">
              <div>
                <div className="font-bold text-slate-900">Berapa hari sebelum acara sebaiknya pesan?</div>
                <div className="text-slate-500 mt-0.5 leading-relaxed">
                  Idealnya pengajuan H-3 hingga H-1 sebelum hari H agar kami dapat menyiapkan stok barang.
                </div>
              </div>

              <div>
                <div className="font-bold text-slate-900">Apakah ada ongkos kirim khusus hajatan?</div>
                <div className="text-slate-500 mt-0.5 leading-relaxed">
                  Gratis Ongkir (dengan subsidi maks Rp 10.000) berlaku untuk pesanan borongan di wilayah Wangon &amp; sekitarnya.
                </div>
              </div>

              <div>
                <div className="font-bold text-slate-900">Apakah pembayaran bisa COD saat barang sampai?</div>
                <div className="text-slate-500 mt-0.5 leading-relaxed">
                  Bisa! Anda dapat melakukan pembayaran via Transfer Bank, QRIS, atau COD saat armada kami mengantarkan sayur ke lokasi hajatan.
                </div>
              </div>
            </div>
          </div>

        </div>

      </div>

      {/* Hajatan Invoice Printable Modal */}
      <HajatanInvoiceModal
        isOpen={isInvoiceOpen}
        onClose={() => setIsInvoiceOpen(false)}
        data={currentInvoice}
      />

    </div>
  );
}
