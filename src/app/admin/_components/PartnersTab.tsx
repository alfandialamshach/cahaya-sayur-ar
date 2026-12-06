'use client';

import { useState } from 'react';
import { useToastStore } from '@/src/store/toastStore';
import { Plus, Edit3, Trash2, Check, X, Handshake } from 'lucide-react';
import { usePartnerStore, Partner } from '@/src/store/partnerStore';
import { askConfirm } from '@/src/store/confirmStore';

export default function PartnersTab() {
  const showToast = useToastStore((state) => state.showToast);
  const { partners, addPartner, updatePartner, deletePartner } = usePartnerStore();
  const [isPartnerModalOpen, setIsPartnerModalOpen] = useState(false);
  const [editingPartner, setEditingPartner] = useState<Partner | null>(null);
  const [partnerNameInput, setPartnerNameInput] = useState('');
  const [partnerCategoryInput, setPartnerCategoryInput] = useState<
    'Pemasok / Supplier' | 'Warung & Resto' | 'Catering & Hajatan'
  >('Warung & Resto');
  const [partnerDescInput, setPartnerDescInput] = useState('');
  const [partnerLogoUrlInput, setPartnerLogoUrlInput] = useState('');

  const handleOpenAddPartner = () => {
    setEditingPartner(null);
    setPartnerNameInput('');
    setPartnerCategoryInput('Warung & Resto');
    setPartnerDescInput('');
    setPartnerLogoUrlInput('');
    setIsPartnerModalOpen(true);
  };

  const handleOpenEditPartner = (partner: Partner) => {
    setEditingPartner(partner);
    setPartnerNameInput(partner.name);
    setPartnerCategoryInput(partner.category);
    setPartnerDescInput(partner.description || '');
    setPartnerLogoUrlInput(partner.logoUrl || '');
    setIsPartnerModalOpen(true);
  };

  const handleSavePartner = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!partnerNameInput.trim()) {
      showToast('Nama mitra tidak boleh kosong!', 'warning');
      return;
    }

    const payload = {
      name: partnerNameInput.trim(),
      category: partnerCategoryInput,
      description: partnerDescInput.trim(),
      logoUrl: partnerLogoUrlInput.trim(),
    };
    const ok = editingPartner ? await updatePartner(editingPartner.id, payload) : await addPartner(payload);
    if (!ok) return;
    showToast(
      editingPartner
        ? `Mitra "${partnerNameInput}" berhasil diperbarui!`
        : `Mitra baru "${partnerNameInput}" berhasil ditambahkan!`,
      'success',
    );

    setIsPartnerModalOpen(false);
  };

  // Promo Store State

  return (
    <>
      <div className="space-y-6">
        <div className="bg-slate-800/90 border border-slate-700/80 rounded-3xl p-6 shadow-xl space-y-6">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-slate-700 pb-4">
            <div>
              <h2 className="text-lg font-black text-white flex items-center gap-2">
                <Handshake className="w-5 h-5 text-amber-400" />
                <span>Daftar Mitra &amp; Kerjasama Kami ({partners.length})</span>
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Kelola nama warung makan, resto, catering, atau penyuplai yang ditampilkan di website.
              </p>
            </div>

            <button
              onClick={handleOpenAddPartner}
              className="bg-emerald-700 hover:bg-emerald-500 text-white text-xs font-extrabold px-4 py-2.5 rounded-xl shadow-md transition-all flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>Tambah Mitra Baru</span>
            </button>
          </div>

          {partners.length === 0 && (
            <div className="bg-slate-800/60 border border-dashed border-slate-700 rounded-2xl p-10 text-center text-sm text-slate-400">
              Belum ada mitra. Klik tombol tambah untuk menambahkan mitra pertama.
            </div>
          )}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {partners.map((partner) => (
              <div
                key={partner.id}
                className="bg-slate-900 border border-slate-700/80 rounded-2xl p-5 space-y-3 flex flex-col justify-between"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-extrabold uppercase px-2.5 py-0.5 rounded-full bg-emerald-950 text-emerald-300 border border-emerald-800">
                      {partner.category}
                    </span>
                  </div>
                  <h3 className="font-extrabold text-white text-base">{partner.name}</h3>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    {partner.description || 'Tidak ada deskripsi'}
                  </p>
                </div>

                <div className="border-t border-slate-700/80 pt-3 flex items-center justify-end gap-2">
                  <button
                    onClick={() => handleOpenEditPartner(partner)}
                    className="p-2 bg-slate-700 hover:bg-slate-600 text-slate-200 rounded-xl text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>Edit</span>
                  </button>
                  <button
                    onClick={async () => {
                      if (
                        (await askConfirm(`Hapus mitra "${partner.name}"?`, { confirmLabel: 'Ya, hapus' })) &&
                        (await deletePartner(partner.id))
                      ) {
                        showToast(`Mitra "${partner.name}" dihapus.`, 'info');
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
      </div>
      {isPartnerModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-slate-800 border border-slate-700 rounded-3xl max-w-lg w-full p-6 sm:p-8 space-y-6 shadow-2xl relative my-auto">
            <div className="flex items-center justify-between border-b border-slate-700 pb-4">
              <h3 className="font-extrabold text-lg text-white flex items-center gap-2">
                <Handshake className="w-5 h-5 text-amber-400" />
                <span>{editingPartner ? 'Edit Data Mitra' : 'Tambah Mitra Baru'}</span>
              </h3>
              <button onClick={() => setIsPartnerModalOpen(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSavePartner} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-300 uppercase mb-1">Nama Mitra / Usaha *</label>
                <input
                  type="text"
                  required
                  value={partnerNameInput}
                  onChange={(e) => setPartnerNameInput(e.target.value)}
                  placeholder="Contoh: Warung Makan Bu Yanti"
                  className="w-full bg-slate-900 border border-slate-700 text-white rounded-xl px-4 py-2.5 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 uppercase mb-1">Kategori Mitra *</label>
                <select
                  value={partnerCategoryInput}
                  onChange={(e) =>
                    setPartnerCategoryInput(
                      e.target.value as 'Pemasok / Supplier' | 'Warung & Resto' | 'Catering & Hajatan',
                    )
                  }
                  className="w-full bg-slate-900 border border-slate-700 text-white rounded-xl px-3 py-2.5 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
                >
                  <option value="Warung & Resto">Warung &amp; Resto</option>
                  <option value="Catering & Hajatan">Catering &amp; Hajatan</option>
                  <option value="Pemasok / Supplier">Pemasok / Supplier</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 uppercase mb-1">
                  Deskripsi Singkat (Opsional)
                </label>
                <input
                  type="text"
                  value={partnerDescInput}
                  onChange={(e) => setPartnerDescInput(e.target.value)}
                  placeholder="Contoh: Pelanggan rutin sayuran harian Wangon"
                  className="w-full bg-slate-900 border border-slate-700 text-white rounded-xl px-4 py-2.5 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 uppercase mb-1">
                  URL Logo Mitra (Opsional)
                </label>
                <input
                  type="text"
                  value={partnerLogoUrlInput}
                  onChange={(e) => setPartnerLogoUrlInput(e.target.value)}
                  placeholder="https://..."
                  className="w-full bg-slate-900 border border-slate-700 text-white rounded-xl px-4 py-2.5 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div className="pt-4 flex justify-end gap-3 border-t border-slate-700">
                <button
                  type="button"
                  onClick={() => setIsPartnerModalOpen(false)}
                  className="px-4 py-2.5 bg-slate-700 hover:bg-slate-600 text-slate-200 font-bold text-xs rounded-xl transition-colors cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 bg-emerald-700 hover:bg-emerald-500 text-white font-extrabold text-xs rounded-xl shadow-lg shadow-emerald-600/30 transition-all cursor-pointer flex items-center gap-1.5"
                >
                  <Check className="w-4 h-4" />
                  <span>Simpan Mitra</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
