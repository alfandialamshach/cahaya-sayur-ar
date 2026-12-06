'use client';

import { useState, useMemo } from 'react';
import SafeImage from '@/src/components/SafeImage';
import { Product, CategorySlug } from '@/src/types/product';
import { useCategoryStore } from '@/src/store/categoryStore';
import { useToastStore } from '@/src/store/toastStore';
import { Plus, Search, Edit3, Trash2, Download, RefreshCw, Check, X, Sparkles, Package, Tag, Star } from 'lucide-react';
import { adminCreateProduct, adminUpdateProduct, adminDeleteProduct } from '@/src/services/api';
import { formatRupiah } from '@/src/utils/format';
import { askConfirm } from '@/src/store/confirmStore';
import { availableStock } from '@/src/utils/stock';

const LOW_STOCK = 10; // sama dengan lowStockLimit di backend (laporan harian)

export default function ProductsTab({
  products,
  setProducts,
  loading,
  fetchProducts,
}: {
  products: Product[];
  setProducts: React.Dispatch<React.SetStateAction<Product[]>>;
  loading: boolean;
  fetchProducts: () => Promise<void>;
}) {
  const showToast = useToastStore((state) => state.showToast);
  const CATEGORIES = useCategoryStore((state) => state.categories);
  // Filters for products
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('semua');

  // Modal State for Products
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);

  // Form State for Products
  const [formData, setFormData] = useState({
    name: '',
    category: 'sayuran' as CategorySlug,
    price: '',
    originalPrice: '',
    stock: '',
    unit: '250 gram',
    image: '',
    description: '',
    origin: 'Lokal',
    featured: true,
    isNew: false,
  });

  // Open Modal for Create or Edit
  const openModal = (prod?: Product) => {
    if (prod) {
      setEditingProduct(prod);
      setFormData({
        name: prod.name,
        category: prod.category,
        price: prod.price.toString(),
        originalPrice: prod.originalPrice ? prod.originalPrice.toString() : '',
        stock: prod.stock.toString(),
        unit: prod.unit,
        image: prod.image,
        description: prod.description || '',
        origin: prod.origin || 'Lokal',
        featured: !!prod.featured,
        isNew: !!prod.isNew,
      });
    } else {
      setEditingProduct(null);
      setFormData({
        name: '',
        category: 'sayuran',
        price: '',
        originalPrice: '',
        stock: '50',
        unit: '250 gram',
        image: 'https://images.unsplash.com/photo-1540420773420-3366772f4999?auto=format&fit=crop&w=800&q=80',
        description: '',
        origin: 'Lokal',
        featured: true,
        isNew: true,
      });
    }
    setIsModalOpen(true);
  };

  // Save Product (Create or Edit)
  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.name.trim() || !formData.price) {
      showToast('Nama dan Harga produk wajib diisi!', 'error');
      return;
    }

    const categoryObj = CATEGORIES.find((c) => c.slug === formData.category);
    const categoryName = categoryObj ? categoryObj.name : 'Sayuran Segar';

    const payload: Partial<Product> = {
      name: formData.name.trim(),
      slug: formData.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, ''),
      category: formData.category,
      categoryName,
      price: parseFloat(formData.price),
      originalPrice: formData.originalPrice ? parseFloat(formData.originalPrice) : undefined,
      stock: parseInt(formData.stock) || 0,
      unit: formData.unit.trim() || '250 gram',
      image:
        formData.image.trim() ||
        'https://images.unsplash.com/photo-1540420773420-3366772f4999?auto=format&fit=crop&w=800&q=80',
      description: formData.description.trim() || 'Produk berkualitas dari Cahaya Sayur AR.',
      origin: formData.origin.trim() || 'Lokal',
      featured: formData.featured,
      isNew: formData.isNew,
      rating: editingProduct ? editingProduct.rating : 0,
      reviewsCount: editingProduct ? editingProduct.reviewsCount : 0,
    };

    try {
      if (editingProduct) {
        const fullPayload: Product = { ...editingProduct, ...(payload as Product) };
        await adminUpdateProduct(editingProduct.id, fullPayload);
        setProducts(products.map((p) => (p.id === editingProduct.id ? fullPayload : p)));
        showToast(`Produk "${payload.name}" berhasil diperbarui ke database!`, 'success');
      } else {
        const created = await adminCreateProduct(payload);
        if (!created) throw new Error('Server tidak mengembalikan produk baru');
        setProducts([created, ...products]);
        showToast(`Produk baru "${payload.name}" berhasil ditambahkan ke database!`, 'success');
      }
      setIsModalOpen(false);
    } catch (err) {
      console.error('Failed saving product:', err);
      showToast('Gagal menyimpan produk ke server. Perubahan tidak disimpan.', 'error');
    }
  };

  // Delete Product
  const handleDeleteProduct = async (id: number, name: string) => {
    if (!(await askConfirm(`Hapus produk "${name}" secara permanen?`, { confirmLabel: 'Ya, hapus' }))) return;

    try {
      await adminDeleteProduct(id);
    } catch (err) {
      console.error('Failed to delete via API:', err);
      showToast('Gagal menghapus produk di server.', 'error');
      return;
    }

    const updated = products.filter((p) => p.id !== id);
    setProducts(updated);
    showToast(`Produk "${name}" berhasil dihapus`, 'info');
  };

  // Export JSON Backup
  const handleExportJSON = () => {
    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(products, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute('href', dataStr);
    downloadAnchor.setAttribute('download', `products-cahayasayur-${new Date().toISOString().slice(0, 10)}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
    showToast('File backup products.json berhasil diunduh!', 'success');
  };

  // Filtered products list
  const filteredProducts = useMemo(() => {
    let result = [...products];

    if (selectedCategory !== 'semua') {
      result = result.filter((p) => p.category === selectedCategory);
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      result = result.filter((p) => p.name.toLowerCase().includes(q) || p.categoryName.toLowerCase().includes(q));
    }

    return result;
  }, [products, searchQuery, selectedCategory]);

  const totalStock = useMemo(() => products.reduce((sum, p) => sum + availableStock(p), 0), [products]);
  const lowStockCount = useMemo(() => products.filter((p) => availableStock(p) <= LOW_STOCK).length, [products]);
  const featuredCount = useMemo(() => products.filter((p) => p.featured).length, [products]);
  const avgPrice = useMemo(
    () => (products.length > 0 ? Math.round(products.reduce((sum, p) => sum + p.price, 0) / products.length) : 0),
    [products],
  );

  return (
    <>
      <div className="space-y-8">
        {/* STATS OVERVIEW CARDS */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-slate-800/90 border border-slate-700/80 rounded-2xl p-5 space-y-1 shadow-sm">
            <div className="flex items-center justify-between text-slate-400 text-xs font-bold">
              <span>Total Produk</span>
              <Package className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="text-2xl sm:text-3xl font-black text-white">{products.length}</div>
            <div className="text-[11px] text-emerald-400 font-semibold">Tersedia di katalog</div>
          </div>

          <div className="bg-slate-800/90 border border-slate-700/80 rounded-2xl p-5 space-y-1 shadow-sm">
            <div className="flex items-center justify-between text-slate-400 text-xs font-bold">
              <span>Total Stok Tersebar</span>
              <Sparkles className="w-4 h-4 text-amber-400" />
            </div>
            <div className="text-2xl sm:text-3xl font-black text-white">{totalStock}</div>
            <div className={`text-[11px] font-semibold ${lowStockCount > 0 ? 'text-rose-400' : 'text-amber-400'}`}>
              {lowStockCount > 0 ? `${lowStockCount} produk stok menipis/habis` : 'Unit siap dipanen/jual'}
            </div>
          </div>

          <div className="bg-slate-800/90 border border-slate-700/80 rounded-2xl p-5 space-y-1 shadow-sm">
            <div className="flex items-center justify-between text-slate-400 text-xs font-bold">
              <span>Produk Unggulan</span>
              <Star className="w-4 h-4 text-amber-400 fill-amber-400" />
            </div>
            <div className="text-2xl sm:text-3xl font-black text-white">{featuredCount}</div>
            <div className="text-[11px] text-slate-400 font-semibold">Tampil di beranda</div>
          </div>

          <div className="bg-slate-800/90 border border-slate-700/80 rounded-2xl p-5 space-y-1 shadow-sm">
            <div className="flex items-center justify-between text-slate-400 text-xs font-bold">
              <span>Rata-Rata Harga</span>
              <Tag className="w-4 h-4 text-teal-400" />
            </div>
            <div className="text-xl sm:text-2xl font-black text-white">{formatRupiah(avgPrice)}</div>
            <div className="text-[11px] text-teal-400 font-semibold">Per item produk</div>
          </div>
        </div>

        {/* CONTROLS BAR */}
        <div className="bg-slate-800/90 border border-slate-700/80 rounded-2xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-sm">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 flex-1">
            <div className="relative flex-1">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari produk di admin..."
                className="w-full bg-slate-900 border border-slate-700 text-white rounded-xl pl-9 pr-4 py-2 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            </div>

            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="bg-slate-900 border border-slate-700 text-slate-200 rounded-xl px-3 py-2 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
            >
              <option value="semua">Semua Kategori ({products.length})</option>
              {CATEGORIES.map((cat) => (
                <option key={cat.id} value={cat.slug}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              onClick={() => openModal()}
              className="bg-emerald-700 hover:bg-emerald-500 text-white font-extrabold px-4 py-2 rounded-xl text-xs flex items-center gap-1.5 shadow-md shadow-emerald-600/30 transition-all cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Tambah Produk Baru</span>
            </button>

            <button
              onClick={handleExportJSON}
              className="bg-slate-700 hover:bg-slate-600 text-slate-200 border border-slate-600 font-bold px-3 py-2 rounded-xl text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
              title="Unduh Backup File JSON"
            >
              <Download className="w-4 h-4 text-emerald-400" />
              <span>Backup JSON</span>
            </button>

            <button
              onClick={fetchProducts}
              className="p-2 bg-slate-700 hover:bg-slate-600 text-slate-300 rounded-xl transition-colors cursor-pointer"
              title="Refresh Data"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {/* PRODUCTS TABLE */}
        <div className="bg-slate-800/90 border border-slate-700/80 rounded-2xl overflow-hidden shadow-sm">
          {loading ? (
            <div className="p-12 text-center text-slate-400 font-bold text-sm">
              <RefreshCw className="w-8 h-8 animate-spin text-emerald-500 mx-auto mb-2" />
              Memuat data produk...
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="p-12 text-center space-y-2">
              <Package className="w-12 h-12 text-slate-600 mx-auto mb-1" />
              <div className="text-slate-300 font-bold text-sm">Tidak ada produk ditemukan</div>
              <div className="text-slate-500 text-xs">Coba ubah kata kunci pencarian atau kategori</div>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs block md:table">
                <thead className="hidden md:table-header-group bg-slate-900/80 text-slate-300 uppercase font-extrabold border-b border-slate-700/80">
                  <tr>
                    <th className="py-3.5 px-4">Produk</th>
                    <th className="py-3.5 px-4">Kategori</th>
                    <th className="py-3.5 px-4">Harga Jual</th>
                    <th className="py-3.5 px-4">Stok</th>
                    <th className="py-3.5 px-4 text-center">Status</th>
                    <th className="py-3.5 px-4 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="block md:table-row-group divide-y divide-slate-700/60 text-slate-200 font-medium">
                  {filteredProducts.map((p) => (
                    <tr
                      key={p.id}
                      className="block md:table-row px-4 py-3 md:p-0 hover:bg-slate-700/30 transition-colors"
                    >
                      <td
                        data-label="Produk"
                        className="block md:table-cell py-1.5 md:py-3 md:px-4 before:content-[attr(data-label)] before:block md:before:hidden before:text-[10px] before:uppercase before:font-bold before:text-slate-500 before:mb-0.5"
                      >
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-xl overflow-hidden bg-slate-900 shrink-0 border border-slate-700 relative">
                            <SafeImage src={p.image} alt={p.name} fill sizes="40px" className="object-cover" />
                          </div>
                          <div>
                            <div className="font-bold text-white text-sm">{p.name}</div>
                            <div className="text-[11px] text-slate-400">
                              {p.unit} &bull; {p.origin || 'Lokal'}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td
                        data-label="Kategori"
                        className="block md:table-cell py-1.5 md:py-3 md:px-4 before:content-[attr(data-label)] before:block md:before:hidden before:text-[10px] before:uppercase before:font-bold before:text-slate-500 before:mb-0.5"
                      >
                        <span className="bg-slate-700 text-slate-200 px-2.5 py-1 rounded-lg text-[11px] font-semibold">
                          {p.categoryName}
                        </span>
                      </td>
                      <td
                        data-label="Harga Jual"
                        className="block md:table-cell py-1.5 md:py-3 md:px-4 before:content-[attr(data-label)] before:block md:before:hidden before:text-[10px] before:uppercase before:font-bold before:text-slate-500 before:mb-0.5"
                      >
                        <div className="font-bold text-emerald-400 text-sm">{formatRupiah(p.price)}</div>
                        {p.originalPrice && (
                          <div className="text-[10px] text-slate-500 line-through">{formatRupiah(p.originalPrice)}</div>
                        )}
                      </td>
                      <td
                        data-label="Stok"
                        className="block md:table-cell py-1.5 md:py-3 md:px-4 before:content-[attr(data-label)] before:block md:before:hidden before:text-[10px] before:uppercase before:font-bold before:text-slate-500 before:mb-0.5"
                      >
                        <span
                          className={`font-bold ${availableStock(p) <= LOW_STOCK ? 'text-rose-400' : 'text-slate-200'}`}
                        >
                          {availableStock(p)} unit
                        </span>
                        {availableStock(p) <= LOW_STOCK && (
                          <span className="ml-2 bg-rose-500/20 text-rose-300 border border-rose-500/30 px-2 py-0.5 rounded text-[10px] font-bold">
                            {availableStock(p) === 0 ? 'Habis' : 'Menipis'}
                          </span>
                        )}
                      </td>
                      <td
                        data-label="Status"
                        className="block md:table-cell py-1.5 md:py-3 md:px-4 md:text-center before:content-[attr(data-label)] before:block md:before:hidden before:text-[10px] before:uppercase before:font-bold before:text-slate-500 before:mb-0.5"
                      >
                        <div className="flex items-center justify-center gap-1">
                          {p.featured && (
                            <span className="bg-amber-500/20 text-amber-300 border border-amber-500/30 px-2 py-0.5 rounded text-[10px] font-bold">
                              Unggulan
                            </span>
                          )}
                          {p.isNew && (
                            <span className="bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 px-2 py-0.5 rounded text-[10px] font-bold">
                              Baru
                            </span>
                          )}
                        </div>
                      </td>
                      <td
                        data-label="Aksi"
                        className="block md:table-cell py-1.5 md:py-3 md:px-4 md:text-right before:content-[attr(data-label)] before:block md:before:hidden before:text-[10px] before:uppercase before:font-bold before:text-slate-500 before:mb-0.5"
                      >
                        <div className="flex items-center md:justify-end gap-2">
                          <button
                            onClick={() => openModal(p)}
                            className="p-2 bg-slate-700 hover:bg-emerald-700 text-slate-200 hover:text-white rounded-xl transition-colors cursor-pointer"
                            title="Edit Produk"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDeleteProduct(p.id, p.name)}
                            className="p-2 bg-slate-700 hover:bg-rose-600 text-slate-200 hover:text-white rounded-xl transition-colors cursor-pointer"
                            title="Hapus Produk"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-slate-800 border border-slate-700 rounded-3xl max-w-xl w-full p-6 sm:p-8 space-y-6 shadow-2xl relative max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-700 pb-4">
              <h3 className="font-extrabold text-lg text-white">
                {editingProduct ? 'Edit Data Produk' : 'Tambah Produk Baru'}
              </h3>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-300 uppercase mb-1">Nama Produk *</label>
                <input
                  type="text"
                  required
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="Contoh: Bayam Segar Hydroponik"
                  className="w-full bg-slate-900 border border-slate-700 text-white rounded-xl px-4 py-2.5 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-300 uppercase mb-1">Kategori *</label>
                  <select
                    value={formData.category}
                    onChange={(e) => setFormData({ ...formData, category: e.target.value as CategorySlug })}
                    className="w-full bg-slate-900 border border-slate-700 text-white rounded-xl px-3 py-2.5 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c.id} value={c.slug}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 uppercase mb-1">Satuan *</label>
                  <input
                    type="text"
                    required
                    value={formData.unit}
                    onChange={(e) => setFormData({ ...formData, unit: e.target.value })}
                    placeholder="Contoh: 250 gram / 1 kg"
                    className="w-full bg-slate-900 border border-slate-700 text-white rounded-xl px-4 py-2.5 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-300 uppercase mb-1">Harga Jual (Rp) *</label>
                  <input
                    type="number"
                    required
                    value={formData.price}
                    onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                    placeholder="Contoh: 6500"
                    className="w-full bg-slate-900 border border-slate-700 text-white rounded-xl px-4 py-2.5 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 uppercase mb-1">Harga Asli (Diskon)</label>
                  <input
                    type="number"
                    value={formData.originalPrice}
                    onChange={(e) => setFormData({ ...formData, originalPrice: e.target.value })}
                    placeholder="Contoh: 8000"
                    className="w-full bg-slate-900 border border-slate-700 text-white rounded-xl px-4 py-2.5 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-300 uppercase mb-1">Jumlah Stok *</label>
                  <input
                    type="number"
                    required
                    value={formData.stock}
                    onChange={(e) => setFormData({ ...formData, stock: e.target.value })}
                    placeholder="50"
                    className="w-full bg-slate-900 border border-slate-700 text-white rounded-xl px-4 py-2.5 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 uppercase mb-1">Asal Produk</label>
                  <input
                    type="text"
                    value={formData.origin}
                    onChange={(e) => setFormData({ ...formData, origin: e.target.value })}
                    placeholder="Lokal Wangon"
                    className="w-full bg-slate-900 border border-slate-700 text-white rounded-xl px-4 py-2.5 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 uppercase mb-1">URL Gambar Produk</label>
                <input
                  type="text"
                  value={formData.image}
                  onChange={(e) => setFormData({ ...formData, image: e.target.value })}
                  placeholder="https://images.unsplash.com/..."
                  className="w-full bg-slate-900 border border-slate-700 text-white rounded-xl px-4 py-2.5 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 uppercase mb-1">Deskripsi Produk</label>
                <textarea
                  rows={2}
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Deskripsi singkat produk segar..."
                  className="w-full bg-slate-900 border border-slate-700 text-white rounded-xl p-3 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div className="flex items-center gap-6 pt-2">
                <label className="flex items-center gap-2 cursor-pointer text-xs text-slate-300 font-bold">
                  <input
                    type="checkbox"
                    checked={formData.featured}
                    onChange={(e) => setFormData({ ...formData, featured: e.target.checked })}
                    className="rounded text-emerald-500 focus:ring-emerald-500"
                  />
                  <span>Produk Unggulan</span>
                </label>

                <label className="flex items-center gap-2 cursor-pointer text-xs text-slate-300 font-bold">
                  <input
                    type="checkbox"
                    checked={formData.isNew}
                    onChange={(e) => setFormData({ ...formData, isNew: e.target.checked })}
                    className="rounded text-emerald-500 focus:ring-emerald-500"
                  />
                  <span>Produk Baru</span>
                </label>
              </div>

              <div className="pt-4 flex justify-end gap-3 border-t border-slate-700">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2.5 bg-slate-700 hover:bg-slate-600 text-slate-200 font-bold text-xs rounded-xl transition-colors cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 bg-emerald-700 hover:bg-emerald-500 text-white font-extrabold text-xs rounded-xl shadow-lg shadow-emerald-600/30 transition-all cursor-pointer flex items-center gap-1.5"
                >
                  <Check className="w-4 h-4" />
                  <span>Simpan Produk</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
