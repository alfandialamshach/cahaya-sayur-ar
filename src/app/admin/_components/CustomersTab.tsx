'use client';

import { useState, useMemo } from 'react';
import { useToastStore } from '@/src/store/toastStore';
import type { OrderRecord } from '@/src/types/order';
import { useHydrated } from '@/src/hooks/useHydrated';
import { Search, Download, FileText, PhoneCall, Users } from 'lucide-react';
import { formatRupiah } from '@/src/utils/format';
import type { CustomerRow } from './customers';
import { whatsappUrl } from '@/src/utils/phone';

export default function CustomersTab({ orders, customers }: { orders: OrderRecord[]; customers: CustomerRow[] }) {
  const showToast = useToastStore((state) => state.showToast);
  const isHydrated = useHydrated();
  const [customerSearch, setCustomerSearch] = useState('');

  const filteredCustomers = useMemo(() => {
    if (!customerSearch.trim()) return customers;
    const q = customerSearch.toLowerCase().trim();
    return customers.filter(
      (c) => c.name.toLowerCase().includes(q) || c.whatsapp.includes(q) || c.address.toLowerCase().includes(q),
    );
  }, [customers, customerSearch]);

  const handleExportCustomersCSV = () => {
    let csv = 'Nama Lengkap,Nomor WhatsApp,Alamat,Kecamatan,Jumlah Pesanan,Total Belanja (Rp),Pesanan Terakhir\n';
    customers.forEach((c) => {
      csv += `"${c.name.replace(/"/g, '""')}","${c.whatsapp}","${c.address.replace(/"/g, '""')}","${c.subDistrict}",${c.orderCount},${c.totalSpent},"${c.lastOrderDate}"\n`;
    });
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `data-pelanggan-cahayasayur-${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast('File Data Pelanggan (CSV/Excel) berhasil diunduh!', 'success');
  };

  return (
    <div className="space-y-6">
      {/* STATS OVERVIEW CARDS */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-slate-800/90 border border-slate-700/80 rounded-2xl p-5 space-y-1 shadow-sm">
          <div className="flex items-center justify-between text-slate-400 text-xs font-bold">
            <span>Total Pelanggan Terdata</span>
            <Users className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-2xl font-black text-white">{customers.length} Pemesan</div>
          <p className="text-[11px] text-emerald-400 font-medium">Berdasarkan riwayat transaksi</p>
        </div>

        <div className="bg-slate-800/90 border border-slate-700/80 rounded-2xl p-5 space-y-1 shadow-sm">
          <div className="flex items-center justify-between text-slate-400 text-xs font-bold">
            <span>Total Riwayat Pesanan</span>
            <FileText className="w-4 h-4 text-teal-400" />
          </div>
          <div className="text-2xl font-black text-white">{isHydrated ? orders.length : 0} Transaksi</div>
          <p className="text-[11px] text-slate-400 font-medium">Checkout Web &amp; Borongan Hajatan</p>
        </div>

        <div className="bg-slate-800/90 border border-slate-700/80 rounded-2xl p-5 space-y-1 shadow-sm">
          <div className="flex items-center justify-between text-slate-400 text-xs font-bold">
            <span>Ekspor Data Excel</span>
            <Download className="w-4 h-4 text-amber-400" />
          </div>
          <div className="pt-1">
            <button
              onClick={handleExportCustomersCSV}
              className="w-full bg-emerald-700 hover:bg-emerald-500 text-white font-extrabold text-xs py-2.5 px-4 rounded-xl shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Download File Excel (CSV)</span>
            </button>
          </div>
        </div>
      </div>

      {/* TABLE & SEARCH CARD */}
      <div className="bg-slate-800/90 border border-slate-700/80 rounded-3xl p-6 shadow-xl space-y-6">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-slate-700 pb-4">
          <div>
            <h2 className="text-lg font-black text-white flex items-center gap-2">
              <Users className="w-5 h-5 text-emerald-400" />
              <span>Buku Alamat &amp; Data Pelanggan ({filteredCustomers.length})</span>
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Daftar otomatis kontak pelanggan yang pernah melakukan pemesanan di Cahaya Sayur AR.
            </p>
          </div>

          <div className="relative w-full sm:w-72">
            <input
              type="text"
              value={customerSearch}
              onChange={(e) => setCustomerSearch(e.target.value)}
              placeholder="Cari nama / nomor WA / alamat..."
              className="w-full bg-slate-900 border border-slate-700 text-white rounded-xl pl-9 pr-4 py-2 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          </div>
        </div>

        {/* TABLE */}
        {filteredCustomers.length === 0 ? (
          <div className="text-center py-12 text-slate-400 space-y-3">
            <Users className="w-12 h-12 text-slate-600 mx-auto" />
            <p className="text-sm font-bold">Belum ada data pelanggan yang cocok</p>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-slate-700">
            <table className="w-full text-left border-collapse text-xs block md:table">
              <thead className="hidden md:table-header-group">
                <tr className="bg-slate-900/80 text-slate-400 font-extrabold border-b border-slate-700 uppercase tracking-wider text-[10px]">
                  <th className="p-4">Pelanggan</th>
                  <th className="p-4">Nomor WhatsApp</th>
                  <th className="p-4">Alamat &amp; Area</th>
                  <th className="p-4">Frekuensi Order</th>
                  <th className="p-4">Total Belanja (Rp)</th>
                  <th className="p-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="block md:table-row-group divide-y divide-slate-700/60 font-medium text-slate-300">
                {filteredCustomers.map((c, idx) => {
                  const waLink = whatsappUrl(
                    c.whatsapp,
                    `Halo Kak ${c.name}! Terima kasih telah belanja di Cahaya Sayur AR Wangon 🥬. Ada stok sayur & bumbu segar pilihan hari ini. Apakah ada kebutuhan dapur yang bisa kami bantu?`,
                  );

                  return (
                    <tr
                      key={idx}
                      className="block md:table-row px-4 py-3 md:p-0 hover:bg-slate-700/40 transition-colors"
                    >
                      <td
                        data-label="Pelanggan"
                        className="block md:table-cell py-1.5 md:py-0 md:p-4 before:content-[attr(data-label)] before:block md:before:hidden before:text-[10px] before:uppercase before:font-bold before:text-slate-500 before:mb-0.5"
                      >
                        <div className="font-bold text-white text-sm">{c.name}</div>
                        <div className="text-[10px] text-slate-400">Terakhir: {c.lastOrderDate}</div>
                      </td>
                      <td
                        data-label="WhatsApp"
                        className="block md:table-cell py-1.5 md:py-0 md:p-4 font-mono font-bold text-emerald-400 before:content-[attr(data-label)] before:block md:before:hidden before:text-[10px] before:uppercase before:font-bold before:text-slate-500 before:mb-0.5"
                      >
                        {c.whatsapp}
                      </td>
                      <td
                        data-label="Alamat"
                        className="block md:table-cell py-1.5 md:py-0 md:p-4 before:content-[attr(data-label)] before:block md:before:hidden before:text-[10px] before:uppercase before:font-bold before:text-slate-500 before:mb-0.5"
                      >
                        <div className="text-slate-200">{c.address}</div>
                        <div className="text-[10px] text-emerald-400 font-semibold">{c.subDistrict}</div>
                      </td>
                      <td
                        data-label="Frekuensi Order"
                        className="block md:table-cell py-1.5 md:py-0 md:p-4 before:content-[attr(data-label)] before:block md:before:hidden before:text-[10px] before:uppercase before:font-bold before:text-slate-500 before:mb-0.5"
                      >
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-950 text-emerald-300 border border-emerald-800 font-bold text-[11px]">
                          {c.orderCount}x Pesanan
                        </span>
                      </td>
                      <td
                        data-label="Total Belanja"
                        className="block md:table-cell py-1.5 md:py-0 md:p-4 font-bold text-white text-sm before:content-[attr(data-label)] before:block md:before:hidden before:text-[10px] before:uppercase before:font-bold before:text-slate-500 before:mb-0.5"
                      >
                        {c.totalSpent > 0 ? formatRupiah(c.totalSpent) : 'Request Borongan'}
                      </td>
                      <td
                        data-label="Aksi"
                        className="block md:table-cell py-1.5 md:py-0 md:p-4 md:text-right before:content-[attr(data-label)] before:block md:before:hidden before:text-[10px] before:uppercase before:font-bold before:text-slate-500 before:mb-0.5"
                      >
                        <a
                          href={waLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-500 text-white font-extrabold text-xs shadow-md transition-all"
                        >
                          <PhoneCall className="w-3.5 h-3.5" />
                          <span>Sapa via WA</span>
                        </a>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
