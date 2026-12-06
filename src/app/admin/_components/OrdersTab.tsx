'use client';

import { useState, useMemo } from 'react';
import { useToastStore } from '@/src/store/toastStore';
import { ORDER_TRANSITIONS, type OrderRecord } from '@/src/types/order';
import { askConfirm } from '@/src/store/confirmStore';
import { whatsappUrl } from '@/src/utils/phone';
import { useHydrated } from '@/src/hooks/useHydrated';
import InvoiceModal, { InvoiceData } from '@/src/components/InvoiceModal';
import HajatanInvoiceModal, { HajatanInvoiceData } from '@/src/components/HajatanInvoiceModal';
import { Search, Trash2, RefreshCw, FileText, PhoneCall, PartyPopper, ShoppingBag, Eye, Download } from 'lucide-react';
import { ordersToCsv, downloadCsv } from '@/src/utils/csv';
import { isDokuPayment } from '@/src/utils/payment';
import { adminUpdateOrderStatus, adminDeleteOrder } from '@/src/services/api';
import { formatRupiah } from '@/src/utils/format';
import PrepListPanel from './PrepListPanel';
import DeliveryListPanel from './DeliveryListPanel';

export default function OrdersTab({
  orders,
  setOrders,
}: {
  orders: OrderRecord[];
  setOrders: React.Dispatch<React.SetStateAction<OrderRecord[]>>;
}) {
  const showToast = useToastStore((state) => state.showToast);
  const isHydrated = useHydrated();
  const [orderSearch, setOrderSearch] = useState('');
  const [orderTypeFilter, setOrderTypeFilter] = useState<'semua' | 'checkout' | 'hajatan'>('semua');
  const [orderStatusFilter, setOrderStatusFilter] = useState<string>('semua');

  const handleUpdateOrderStatus = async (id: string, type: 'checkout' | 'hajatan', status: OrderRecord['status']) => {
    // Status akhir tidak bisa dibalik, dan DIBATALKAN mengembalikan stok: minta konfirmasi dulu.
    if (status === 'DIBATALKAN') {
      const ok = await askConfirm(
        `Batalkan pesanan ${id}? Stok barang akan dikembalikan dan status tidak bisa diubah lagi.`,
        { confirmLabel: 'Ya, batalkan' },
      );
      if (!ok) return;
    } else if (status === 'SELESAI') {
      const ok = await askConfirm(`Tandai pesanan ${id} sebagai SELESAI? Status tidak bisa diubah lagi.`, {
        confirmLabel: 'Ya, selesai',
        danger: false,
      });
      if (!ok) return;
    }
    try {
      await adminUpdateOrderStatus(id, type, status);
      setOrders((prev) => prev.map((o) => (o.id === id ? { ...o, status } : o)));
    } catch (err) {
      // State tidak diubah, jadi dropdown kembali ke status server.
      showToast(err instanceof Error ? err.message : 'Gagal mengubah status pesanan di server.', 'error');
    }
  };

  const handleDeleteOrder = async (ord: OrderRecord) => {
    if (!(await askConfirm(`Hapus pesanan ${ord.id} secara permanen?`, { confirmLabel: 'Ya, hapus' }))) return;
    try {
      await adminDeleteOrder(ord.id, ord.type);
      setOrders((prev) => prev.filter((o) => o.id !== ord.id));
      showToast(`Pesanan ${ord.id} dihapus.`, 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal menghapus pesanan di server.', 'error');
    }
  };

  // Modals for viewing invoices in Admin
  const [selectedCheckoutInvoice, setSelectedCheckoutInvoice] = useState<InvoiceData | null>(null);
  const [selectedHajatanInvoice, setSelectedHajatanInvoice] = useState<HajatanInvoiceData | null>(null);

  const filteredOrders = useMemo(() => {
    let result = isHydrated ? [...orders] : [];

    if (orderTypeFilter !== 'semua') {
      result = result.filter((o) => o.type === orderTypeFilter);
    }

    if (orderStatusFilter !== 'semua') {
      result = result.filter((o) => o.status === orderStatusFilter);
    }

    if (orderSearch.trim()) {
      const q = orderSearch.toLowerCase().trim();
      result = result.filter((o) => {
        const name = o.checkoutData?.fullName || o.hajatanData?.fullName || '';
        const wa = o.checkoutData?.whatsapp || o.hajatanData?.whatsapp || '';
        return o.id.toLowerCase().includes(q) || name.toLowerCase().includes(q) || wa.includes(q);
      });
    }

    return result;
  }, [orders, orderTypeFilter, orderStatusFilter, orderSearch, isHydrated]);

  // Customer CRM List aggregation

  const handleViewInvoice = (record: OrderRecord) => {
    if (record.type === 'checkout' && record.checkoutData) {
      setSelectedCheckoutInvoice(record.checkoutData);
    } else if (record.type === 'hajatan' && record.hajatanData) {
      setSelectedHajatanInvoice(record.hajatanData);
    }
  };

  return (
    <>
      <div className="space-y-6">
        <PrepListPanel orders={orders} />
        <DeliveryListPanel orders={orders} />

        {/* ORDERS CONTROLS BAR */}
        <div className="bg-slate-800/90 border border-slate-700/80 rounded-2xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-sm">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 flex-1">
            {/* Search */}
            <div className="relative flex-1">
              <input
                type="text"
                value={orderSearch}
                onChange={(e) => setOrderSearch(e.target.value)}
                placeholder="Cari No. Nota, Nama Pemesan, atau No WA..."
                className="w-full bg-slate-900 border border-slate-700 text-white rounded-xl pl-9 pr-4 py-2 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            </div>

            {/* Filter Type */}
            <select
              value={orderTypeFilter}
              onChange={(e) => setOrderTypeFilter(e.target.value as 'semua' | 'checkout' | 'hajatan')}
              className="bg-slate-900 border border-slate-700 text-slate-200 rounded-xl px-3 py-2 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
            >
              <option value="semua">Semua Transaksi ({orders.length})</option>
              <option value="checkout">Pesanan Toko (Checkout)</option>
              <option value="hajatan">Request Hajatan / Borongan</option>
            </select>

            {/* Filter Status */}
            <select
              value={orderStatusFilter}
              onChange={(e) => setOrderStatusFilter(e.target.value)}
              className="bg-slate-900 border border-slate-700 text-slate-200 rounded-xl px-3 py-2 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
            >
              <option value="semua">Semua Status</option>
              <option value="PENDING">PENDING (Menunggu)</option>
              <option value="DIPROSES">DIPROSES</option>
              <option value="SELESAI">SELESAI</option>
              <option value="DIBATALKAN">DIBATALKAN</option>
            </select>

            <button
              type="button"
              disabled={filteredOrders.length === 0}
              onClick={() =>
                downloadCsv(`pesanan-${new Date().toISOString().slice(0, 10)}.csv`, ordersToCsv(filteredOrders))
              }
              className="bg-slate-900 border border-slate-700 hover:border-emerald-500 disabled:opacity-50 text-slate-200 rounded-xl px-3 py-2 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Ekspor CSV</span>
            </button>
          </div>
        </div>

        {orders.length >= 500 && (
          <p className="text-[11px] text-amber-300 px-1">
            Menampilkan pesanan terbaru saja (maksimal 500 per jenis). Pesanan lama tidak ikut tampil.
          </p>
        )}

        {/* ORDERS TABLE */}
        <div className="bg-slate-800/90 border border-slate-700/80 rounded-2xl overflow-hidden shadow-sm">
          {!isHydrated ? (
            <div className="p-12 text-center text-slate-400 font-bold text-sm">
              <RefreshCw className="w-8 h-8 animate-spin text-emerald-500 mx-auto mb-2" />
              Memuat data nota &amp; pesanan...
            </div>
          ) : filteredOrders.length === 0 ? (
            <div className="p-12 text-center space-y-2">
              <FileText className="w-12 h-12 text-slate-600 mx-auto mb-1" />
              <div className="text-slate-300 font-bold text-sm">Belum Ada Nota / Pesanan Ditemukan</div>
              <div className="text-slate-500 text-xs">
                Pesanan dari pembeli atau request hajatan baru akan otomatis muncul di sini.
              </div>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs block md:table">
                <thead className="hidden md:table-header-group bg-slate-900/80 text-slate-300 uppercase font-extrabold border-b border-slate-700/80">
                  <tr>
                    <th className="py-3.5 px-4">No. Referensi / Tipe</th>
                    <th className="py-3.5 px-4">Tanggal &amp; Pemesan</th>
                    <th className="py-3.5 px-4">Ringkasan Items / Acara</th>
                    <th className="py-3.5 px-4">Total / Budget</th>
                    <th className="py-3.5 px-4 text-center">Status Pesanan</th>
                    <th className="py-3.5 px-4 text-right">Aksi Nota</th>
                  </tr>
                </thead>
                <tbody className="block md:table-row-group divide-y divide-slate-700/60 text-slate-200 font-medium">
                  {filteredOrders.map((ord) => {
                    const isHajatan = ord.type === 'hajatan';
                    const name = isHajatan ? ord.hajatanData?.fullName : ord.checkoutData?.fullName;
                    const wa = isHajatan ? ord.hajatanData?.whatsapp : ord.checkoutData?.whatsapp;
                    const summary = isHajatan
                      ? `${ord.hajatanData?.eventType} (${ord.hajatanData?.eventDate})`
                      : `${ord.checkoutData?.items.length || 0} jenis produk`;
                    const totalStr = isHajatan
                      ? ord.hajatanData?.budget || 'Custom Request'
                      : formatRupiah(ord.checkoutData?.grandTotal || 0);

                    return (
                      <tr
                        key={ord.id}
                        className="block md:table-row px-4 py-3 md:p-0 hover:bg-slate-700/30 transition-colors"
                      >
                        <td
                          data-label="No. Referensi / Tipe"
                          className="block md:table-cell py-1.5 md:py-3 md:px-4 before:content-[attr(data-label)] before:block md:before:hidden before:text-[10px] before:uppercase before:font-bold before:text-slate-500 before:mb-0.5"
                        >
                          <div className="font-mono font-black text-white text-sm">{ord.id}</div>
                          <div className="mt-1">
                            {isHajatan ? (
                              <span className="bg-amber-500/20 text-amber-300 border border-amber-500/40 px-2 py-0.5 rounded text-[10px] font-extrabold inline-flex items-center gap-1">
                                <PartyPopper className="w-3 h-3" />
                                <span>Request Hajatan</span>
                              </span>
                            ) : (
                              <span className="bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 px-2 py-0.5 rounded text-[10px] font-extrabold inline-flex items-center gap-1">
                                <ShoppingBag className="w-3 h-3" />
                                <span>Pesanan Toko</span>
                              </span>
                            )}
                          </div>
                        </td>

                        <td
                          data-label="Pemesan"
                          className="block md:table-cell py-1.5 md:py-3 md:px-4 before:content-[attr(data-label)] before:block md:before:hidden before:text-[10px] before:uppercase before:font-bold before:text-slate-500 before:mb-0.5"
                        >
                          <div className="font-bold text-white">{name || 'Pelanggan'}</div>
                          <div className="text-[11px] text-slate-400">WA: {wa}</div>
                          <div className="text-[10px] text-slate-500">
                            {(isHajatan ? ord.hajatanData?.date : ord.checkoutData?.date) || ord.createdAt}
                          </div>
                        </td>

                        <td
                          data-label="Ringkasan"
                          className="block md:table-cell py-1.5 md:py-3 md:px-4 before:content-[attr(data-label)] before:block md:before:hidden before:text-[10px] before:uppercase before:font-bold before:text-slate-500 before:mb-0.5"
                        >
                          <div className="font-semibold text-slate-200">{summary}</div>
                          <div className="text-[10px] text-slate-400 line-clamp-1">
                            {isHajatan ? ord.hajatanData?.address : ord.checkoutData?.shippingZoneName}
                          </div>
                        </td>

                        <td
                          data-label="Total / Budget"
                          className="block md:table-cell py-1.5 md:py-3 md:px-4 before:content-[attr(data-label)] before:block md:before:hidden before:text-[10px] before:uppercase before:font-bold before:text-slate-500 before:mb-0.5"
                        >
                          <div className="font-black text-emerald-400 text-sm">{totalStr}</div>
                          {!isHajatan && ord.checkoutData && isDokuPayment(ord.checkoutData.paymentMethod) && (
                            <span
                              className={`mt-1 inline-block px-2 py-0.5 rounded text-[10px] font-extrabold border ${ord.checkoutData.paymentStatus === 'PAID' ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40' : 'bg-amber-500/20 text-amber-300 border-amber-500/40'}`}
                            >
                              {ord.checkoutData.paymentStatus === 'PAID' ? 'LUNAS (DOKU)' : 'BELUM DIBAYAR (DOKU)'}
                            </span>
                          )}
                        </td>

                        <td
                          data-label="Status"
                          className="block md:table-cell py-1.5 md:py-3 md:px-4 md:text-center before:content-[attr(data-label)] before:block md:before:hidden before:text-[10px] before:uppercase before:font-bold before:text-slate-500 before:mb-0.5"
                        >
                          <select
                            value={ord.status}
                            onChange={(e) =>
                              handleUpdateOrderStatus(ord.id, ord.type, e.target.value as OrderRecord['status'])
                            }
                            disabled={ORDER_TRANSITIONS[ord.status].length === 0}
                            aria-label={`Status pesanan ${ord.id}`}
                            className={`px-2.5 py-1 rounded-xl text-xs font-black uppercase border cursor-pointer disabled:cursor-default ${
                              ord.status === 'SELESAI'
                                ? 'bg-emerald-950 text-emerald-300 border-emerald-700'
                                : ord.status === 'DIPROSES'
                                  ? 'bg-blue-950 text-blue-300 border-blue-700'
                                  : ord.status === 'DIBATALKAN'
                                    ? 'bg-rose-950 text-rose-300 border-rose-700'
                                    : 'bg-amber-950 text-amber-300 border-amber-700'
                            }`}
                          >
                            {[ord.status, ...ORDER_TRANSITIONS[ord.status]].map((s) => (
                              <option key={s} value={s}>
                                {s}
                              </option>
                            ))}
                          </select>
                        </td>

                        <td
                          data-label="Aksi"
                          className="block md:table-cell py-1.5 md:py-3 md:px-4 md:text-right before:content-[attr(data-label)] before:block md:before:hidden before:text-[10px] before:uppercase before:font-bold before:text-slate-500 before:mb-0.5"
                        >
                          <div className="flex items-center md:justify-end gap-2">
                            <button
                              onClick={() => handleViewInvoice(ord)}
                              className="bg-emerald-700 hover:bg-emerald-500 text-white font-extrabold px-3 py-1.5 rounded-xl text-xs flex items-center gap-1.5 shadow-sm transition-all cursor-pointer"
                              title="Lihat & Cetak Nota Resmi"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>Lihat Nota</span>
                            </button>

                            <a
                              href={whatsappUrl(
                                wa || '',
                                `Halo Kak ${name}! Kami dari Admin Cahaya Sayur AR ingin mengonfirmasi pesanan/request nota Anda (${ord.id}).`,
                              )}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="p-2 bg-slate-700 hover:bg-emerald-700 text-slate-200 hover:text-white rounded-xl transition-colors cursor-pointer"
                              title="Hubungi via WhatsApp"
                            >
                              <PhoneCall className="w-3.5 h-3.5" />
                            </a>

                            <button
                              onClick={() => handleDeleteOrder(ord)}
                              disabled={ord.type === 'checkout' && ord.status === 'SELESAI'}
                              className="p-2 bg-slate-700 hover:bg-rose-600 text-slate-200 hover:text-white rounded-xl transition-colors cursor-pointer disabled:opacity-40 disabled:hover:bg-slate-700 disabled:cursor-not-allowed"
                              title={
                                ord.type === 'checkout' && ord.status === 'SELESAI'
                                  ? 'Pesanan SELESAI tidak bisa dihapus (arsip keuangan)'
                                  : 'Hapus Pesanan'
                              }
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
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
      <InvoiceModal
        isOpen={!!selectedCheckoutInvoice}
        onClose={() => setSelectedCheckoutInvoice(null)}
        invoice={selectedCheckoutInvoice}
      />

      <HajatanInvoiceModal
        isOpen={!!selectedHajatanInvoice}
        onClose={() => setSelectedHajatanInvoice(null)}
        data={selectedHajatanInvoice}
      />
    </>
  );
}
