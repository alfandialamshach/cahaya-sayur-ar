'use client';

import { useState } from 'react';
import { Product } from '@/src/types/product';
import { useCategoryStore } from '@/src/store/categoryStore';
import { useToastStore } from '@/src/store/toastStore';
import { usePromoStore, PromoCode } from '@/src/store/promoStore';
import { Plus, Edit3, Trash2, X, Tag } from 'lucide-react';
import { formatRupiah } from '@/src/utils/format';
import { askConfirm } from '@/src/store/confirmStore';

export default function PromosTab({ products }: { products: Product[] }) {
  const showToast = useToastStore((state) => state.showToast);
  const CATEGORIES = useCategoryStore((state) => state.categories);
  const { promos, addPromoCode, updatePromoCode, deletePromoCode, togglePromoStatus } = usePromoStore();
  const [isPromoModalOpen, setIsPromoModalOpen] = useState(false);
  const [editingPromo, setEditingPromo] = useState<PromoCode | null>(null);
  const [promoCodeInput, setPromoCodeInput] = useState('');
  const [promoTypeInput, setPromoTypeInput] = useState<'percentage' | 'fixed'>('percentage');
  const [promoValueInput, setPromoValueInput] = useState<number>(10);
  const [promoMinSubtotalInput, setPromoMinSubtotalInput] = useState<number>(0);
  const [promoIsActiveInput, setPromoIsActiveInput] = useState(true);
  const [promoDescInput, setPromoDescInput] = useState('');
  const [promoScopeInput, setPromoScopeInput] = useState<'all' | 'category' | 'product'>('all');
  const [promoCategoryInput, setPromoCategoryInput] = useState<string>('sayuran');
  const [promoProductIdInput, setPromoProductIdInput] = useState<number>(1);

  const handleOpenAddPromo = () => {
    setEditingPromo(null);
    setPromoCodeInput('');
    setPromoTypeInput('percentage');
    setPromoValueInput(10);
    setPromoMinSubtotalInput(0);
    setPromoIsActiveInput(true);
    setPromoDescInput('');
    setPromoScopeInput('all');
    setPromoCategoryInput('sayuran');
    setPromoProductIdInput(products[0]?.id || 1);
    setIsPromoModalOpen(true);
  };

  const handleOpenEditPromo = (promo: PromoCode) => {
    setEditingPromo(promo);
    setPromoCodeInput(promo.code);
    setPromoTypeInput(promo.discountType);
    setPromoValueInput(promo.discountValue);
    setPromoMinSubtotalInput(promo.minSubtotal);
    setPromoIsActiveInput(promo.isActive);
    setPromoDescInput(promo.description);
    setPromoScopeInput(promo.applicableScope || 'all');
    setPromoCategoryInput(promo.applicableCategory || 'sayuran');
    setPromoProductIdInput(promo.applicableProductId || products[0]?.id || 1);
    setIsPromoModalOpen(true);
  };

  const handleSavePromo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!promoCodeInput.trim()) {
      showToast('Kode voucher tidak boleh kosong!', 'warning');
      return;
    }

    const targetProd = products.find((p) => p.id === Number(promoProductIdInput));

    const promoPayload = {
      code: promoCodeInput,
      discountType: promoTypeInput,
      discountValue: Number(promoValueInput),
      minSubtotal: Number(promoMinSubtotalInput),
      isActive: promoIsActiveInput,
      description: promoDescInput,
      applicableScope: promoScopeInput,
      applicableCategory: promoScopeInput === 'category' ? promoCategoryInput : undefined,
      applicableProductId: promoScopeInput === 'product' ? Number(promoProductIdInput) : undefined,
      applicableProductName: promoScopeInput === 'product' ? targetProd?.name : undefined,
    };

    const ok = editingPromo ? await updatePromoCode(editingPromo.id, promoPayload) : await addPromoCode(promoPayload);
    if (!ok) return;
    showToast(
      editingPromo
        ? `Voucher "${promoCodeInput.toUpperCase()}" berhasil diperbarui!`
        : `Voucher baru "${promoCodeInput.toUpperCase()}" berhasil ditambahkan!`,
      'success',
    );

    setIsPromoModalOpen(false);
  };

  return (
    <>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-800 p-4 sm:p-6 rounded-2xl border border-slate-700 shadow-sm">
          <div>
            <h2 className="text-lg font-black text-white flex items-center gap-2">
              <Tag className="w-5 h-5 text-amber-400" />
              <span>Manajemen Kode Voucher &amp; Promo</span>
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Kelola kode diskon toko yang dapat dipakai pembeli di halaman keranjang belanja.
            </p>
          </div>

          <button
            onClick={handleOpenAddPromo}
            className="bg-emerald-700 hover:bg-emerald-500 text-white text-xs font-extrabold px-4 py-3 rounded-2xl shadow-lg shadow-emerald-600/30 flex items-center justify-center gap-2 cursor-pointer transition-all shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Tambah Voucher Baru</span>
          </button>
        </div>

        {/* Promo Cards Grid */}
        {promos.length === 0 && (
          <div className="bg-slate-800/60 border border-dashed border-slate-700 rounded-2xl p-10 text-center text-sm text-slate-400">
            Belum ada voucher. Klik &quot;Tambah Voucher Baru&quot; untuk membuat yang pertama.
          </div>
        )}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {promos.map((promo) => (
            <div
              key={promo.id}
              className={`bg-slate-800 border rounded-3xl p-5 space-y-4 shadow-md transition-all relative overflow-hidden ${
                promo.isActive ? 'border-slate-700' : 'border-slate-800 opacity-60'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="space-y-1.5">
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-amber-500/20 text-amber-300 border border-amber-500/30 font-mono font-extrabold text-sm tracking-wider">
                    <Tag className="w-3.5 h-3.5" />
                    <span>{promo.code}</span>
                  </div>
                  <p className="text-xs text-slate-400 leading-relaxed">{promo.description || 'Tidak ada deskripsi'}</p>

                  {/* Scope Badge */}
                  <div className="pt-1">
                    {promo.applicableScope === 'product' ? (
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold bg-teal-950 text-teal-300 border border-teal-700 px-2.5 py-0.5 rounded-full">
                        Khusus produk: {promo.applicableProductName || 'Spesifik'}
                      </span>
                    ) : promo.applicableScope === 'category' ? (
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold bg-indigo-950 text-indigo-300 border border-indigo-700 px-2.5 py-0.5 rounded-full">
                        Khusus kategori: {promo.applicableCategory}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold bg-slate-700 text-slate-300 border border-slate-600 px-2.5 py-0.5 rounded-full">
                        Berlaku semua produk
                      </span>
                    )}
                  </div>
                </div>

                <button
                  onClick={async () => {
                    if (await togglePromoStatus(promo.id)) showToast(`Status voucher "${promo.code}" diubah.`, 'info');
                  }}
                  className={`px-3 py-1 rounded-full text-[10px] font-black uppercase border transition-colors shrink-0 cursor-pointer ${
                    promo.isActive
                      ? 'bg-emerald-950 text-emerald-300 border-emerald-700 hover:bg-emerald-900'
                      : 'bg-slate-900 text-slate-400 border-slate-700 hover:bg-slate-800'
                  }`}
                >
                  {promo.isActive ? 'Aktif' : 'Nonaktif'}
                </button>
              </div>

              <div className="border-t border-slate-700/80 pt-3 flex items-center justify-between text-xs">
                <div className="space-y-0.5">
                  <div className="text-slate-400 font-medium">Diskon:</div>
                  <div className="font-extrabold text-emerald-400 text-sm">
                    {promo.discountType === 'percentage'
                      ? `${promo.discountValue}%`
                      : formatRupiah(promo.discountValue)}
                  </div>
                </div>

                <div className="space-y-0.5 text-right">
                  <div className="text-slate-400 font-medium">Min. Belanja:</div>
                  <div className="font-bold text-slate-200">
                    {promo.minSubtotal > 0 ? formatRupiah(promo.minSubtotal) : 'Tidak Ada'}
                  </div>
                </div>
              </div>

              {/* Actions */}
              <div className="border-t border-slate-700/80 pt-3 flex items-center justify-end gap-2">
                <button
                  onClick={() => handleOpenEditPromo(promo)}
                  className="p-2 bg-slate-700 hover:bg-slate-600 text-slate-200 rounded-xl text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Edit</span>
                </button>
                <button
                  onClick={async () => {
                    if (
                      (await askConfirm(`Hapus voucher "${promo.code}"?`, { confirmLabel: 'Ya, hapus' })) &&
                      (await deletePromoCode(promo.id))
                    ) {
                      showToast(`Voucher "${promo.code}" dihapus.`, 'info');
                    }
                  }}
                  className="p-2 bg-rose-600/20 hover:bg-rose-600 text-rose-300 hover:text-white rounded-xl text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Hapus</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
      {isPromoModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-slate-800 border border-slate-700 rounded-3xl max-w-lg w-full p-6 sm:p-8 space-y-6 shadow-2xl relative my-auto">
            <div className="flex items-center justify-between border-b border-slate-700 pb-4">
              <h3 className="font-extrabold text-lg text-white flex items-center gap-2">
                <Tag className="w-5 h-5 text-amber-400" />
                <span>{editingPromo ? 'Edit Kode Voucher' : 'Tambah Voucher Baru'}</span>
              </h3>
              <button onClick={() => setIsPromoModalOpen(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSavePromo} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-300 uppercase mb-1">Kode Voucher *</label>
                <input
                  type="text"
                  required
                  value={promoCodeInput}
                  onChange={(e) => setPromoCodeInput(e.target.value.toUpperCase())}
                  placeholder="Contoh: BAYAM20"
                  className="w-full bg-slate-900 border border-slate-700 text-white rounded-xl px-4 py-2.5 text-sm font-mono font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500 uppercase"
                />
              </div>

              {/* Target Scope Selection */}
              <div>
                <label className="block text-xs font-bold text-slate-300 uppercase mb-1">
                  Cakupan Berlaku Voucher *
                </label>
                <select
                  value={promoScopeInput}
                  onChange={(e) => setPromoScopeInput(e.target.value as 'all' | 'category' | 'product')}
                  className="w-full bg-slate-900 border border-slate-700 text-slate-200 rounded-xl px-3 py-2.5 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
                >
                  <option value="all">Berlaku semua produk (umum)</option>
                  <option value="product">Khusus produk / barang tertentu</option>
                  <option value="category">Khusus kategori produk</option>
                </select>
              </div>

              {/* Specific Product Picker */}
              {promoScopeInput === 'product' && (
                <div className="bg-slate-900 p-3.5 rounded-2xl border border-slate-700 space-y-1.5 animate-in fade-in duration-200">
                  <label className="block text-xs font-bold text-teal-300 uppercase">
                    Pilih Produk Spesifik Target *
                  </label>
                  <select
                    value={promoProductIdInput}
                    onChange={(e) => setPromoProductIdInput(Number(e.target.value))}
                    className="w-full bg-slate-800 border border-slate-700 text-white rounded-xl px-3 py-2.5 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
                  >
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.categoryName}) - {formatRupiah(p.price)}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Specific Category Picker */}
              {promoScopeInput === 'category' && (
                <div className="bg-slate-900 p-3.5 rounded-2xl border border-slate-700 space-y-1.5 animate-in fade-in duration-200">
                  <label className="block text-xs font-bold text-indigo-300 uppercase">
                    Pilih Kategori Produk Target *
                  </label>
                  <select
                    value={promoCategoryInput}
                    onChange={(e) => setPromoCategoryInput(e.target.value)}
                    className="w-full bg-slate-800 border border-slate-700 text-white rounded-xl px-3 py-2.5 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
                  >
                    {CATEGORIES.map((cat) => (
                      <option key={cat.slug} value={cat.slug}>
                        {cat.name} ({cat.slug})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-300 uppercase mb-1">Tipe Diskon *</label>
                  <select
                    value={promoTypeInput}
                    onChange={(e) => setPromoTypeInput(e.target.value as 'percentage' | 'fixed')}
                    className="w-full bg-slate-900 border border-slate-700 text-slate-200 rounded-xl px-3 py-2.5 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
                  >
                    <option value="percentage">Persentase (%)</option>
                    <option value="fixed">Nominal Rp (Potongan Tetap)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 uppercase mb-1">
                    {promoTypeInput === 'percentage' ? 'Nilai Persen (%) *' : 'Nominal Potongan (Rp) *'}
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={promoValueInput}
                    onChange={(e) => setPromoValueInput(Number(e.target.value))}
                    placeholder={promoTypeInput === 'percentage' ? '10' : '5000'}
                    className="w-full bg-slate-900 border border-slate-700 text-white rounded-xl px-4 py-2.5 text-xs font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 uppercase mb-1">
                  Minimal Belanja Subtotal (Rp)
                </label>
                <input
                  type="number"
                  min={0}
                  value={promoMinSubtotalInput}
                  onChange={(e) => setPromoMinSubtotalInput(Number(e.target.value))}
                  placeholder="0 (jika tanpa syarat minimal belanja)"
                  className="w-full bg-slate-900 border border-slate-700 text-white rounded-xl px-4 py-2.5 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 uppercase mb-1">Deskripsi Voucher</label>
                <input
                  type="text"
                  value={promoDescInput}
                  onChange={(e) => setPromoDescInput(e.target.value)}
                  placeholder="Contoh: Diskon 20% khusus Bayam Segar"
                  className="w-full bg-slate-900 border border-slate-700 text-white rounded-xl px-4 py-2.5 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div className="flex items-center gap-2 pt-2">
                <input
                  type="checkbox"
                  id="promoIsActive"
                  checked={promoIsActiveInput}
                  onChange={(e) => setPromoIsActiveInput(e.target.checked)}
                  className="w-4 h-4 rounded text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                />
                <label htmlFor="promoIsActive" className="text-xs font-bold text-slate-200 cursor-pointer">
                  Voucher Aktif &amp; Dapat Digunakan Pembeli
                </label>
              </div>

              <div className="pt-4 flex justify-end gap-3 border-t border-slate-700">
                <button
                  type="button"
                  onClick={() => setIsPromoModalOpen(false)}
                  className="px-4 py-2 bg-slate-700 hover:bg-slate-600 text-slate-300 font-bold text-xs rounded-xl transition-colors cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-emerald-700 hover:bg-emerald-500 text-white font-extrabold text-xs rounded-xl shadow-lg shadow-emerald-600/30 transition-all cursor-pointer"
                >
                  {editingPromo ? 'Simpan Perubahan' : 'Tambah Voucher'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
