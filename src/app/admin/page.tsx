'use client';

import { useState, useEffect, useMemo, useCallback } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Product, CategorySlug } from '@/src/types/product';
import { CATEGORIES } from '@/src/data/products';
import { useToastStore } from '@/src/store/toast';
import { useStoreSettings } from '@/src/store/storeSettings';
import { useOrderStore, OrderRecord } from '@/src/store/orderStore';
import { usePromoStore, PromoCode } from '@/src/store/promoStore';
import { useHydrated } from '@/src/hooks/useHydrated';
import InvoiceModal, { InvoiceData } from '@/src/components/InvoiceModal';
import HajatanInvoiceModal, { HajatanInvoiceData } from '@/src/components/HajatanInvoiceModal';
import { 
  ShieldCheck, 
  Lock, 
  Plus, 
  Search, 
  Edit3, 
  Trash2, 
  Download, 
  RefreshCw, 
  LogOut, 
  Check, 
  X, 
  Sparkles, 
  Package, 
  Tag, 
  Star,
  ArrowLeft,
  Power,
  Key,
  FileText,
  PhoneCall,
  PartyPopper,
  ShoppingBag,
  Eye,
  Users,
  Handshake,
  Send,
  MessageSquare,
  Copy,
  Clock
} from 'lucide-react';

import { usePartnerStore, Partner } from '@/src/store/partnerStore';
import { useCustomerAuthStore } from '@/src/store/customerAuthStore';
import { 
  loginAdminToBackend, 
  adminFetchOrders, 
  adminUpdateOrderStatus, 
  adminDeleteOrder,
  fetchProductsFromBackend,
  adminCreateProduct,
  adminUpdateProduct,
  adminDeleteProduct,
  adminFetchDailySummary,
  adminSendDailySummaryWA,
  verifyAdminSession,
  DailySummaryReport
} from '@/src/services/api';

const ADMIN_PIN = '1234'; // Default PIN

export default function AdminPage() {
  const { customer, logout: logoutCustomer } = useCustomerAuthStore();
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [loginStep, setLoginStep] = useState<'credentials' | 'otp'>('credentials');
  const [identityInput, setIdentityInput] = useState('');
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState(false);
  const [otpInput, setOtpInput] = useState('');
  const [otpLoading, setOtpLoading] = useState(false);
  const [otpCountdown, setOtpCountdown] = useState(300);
  const [devOtpCode, setDevOtpCode] = useState<string | undefined>(undefined);
  const [waUrl, setWaUrl] = useState<string | undefined>(undefined);

  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  // Tab State: 'products' | 'orders' | 'promos' | 'customers' | 'partners' | 'reports'
  const [activeTab, setActiveTab] = useState<'products' | 'orders' | 'promos' | 'customers' | 'partners' | 'reports'>('products');
  const [customerSearch, setCustomerSearch] = useState('');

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

  // Partner Store State
  const { partners, addPartner, updatePartner, deletePartner } = usePartnerStore();
  const [isPartnerModalOpen, setIsPartnerModalOpen] = useState(false);
  const [editingPartner, setEditingPartner] = useState<Partner | null>(null);
  const [partnerNameInput, setPartnerNameInput] = useState('');
  const [partnerCategoryInput, setPartnerCategoryInput] = useState<'Pemasok / Supplier' | 'Warung & Resto' | 'Catering & Hajatan'>('Warung & Resto');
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

  const handleSavePartner = (e: React.FormEvent) => {
    e.preventDefault();
    if (!partnerNameInput.trim()) {
      showToast('Nama mitra tidak boleh kosong!', 'warning');
      return;
    }

    if (editingPartner) {
      updatePartner(editingPartner.id, {
        name: partnerNameInput.trim(),
        category: partnerCategoryInput,
        description: partnerDescInput.trim(),
        logoUrl: partnerLogoUrlInput.trim(),
      });
      showToast(`Mitra "${partnerNameInput}" berhasil diperbarui!`, 'success');
    } else {
      addPartner({
        name: partnerNameInput.trim(),
        category: partnerCategoryInput,
        description: partnerDescInput.trim(),
        logoUrl: partnerLogoUrlInput.trim(),
      });
      showToast(`Mitra baru "${partnerNameInput}" berhasil ditambahkan!`, 'success');
    }

    setIsPartnerModalOpen(false);
  };

  // Promo Store State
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

  const handleSavePromo = (e: React.FormEvent) => {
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

    if (editingPromo) {
      updatePromoCode(editingPromo.id, promoPayload);
      showToast(`Voucher "${promoCodeInput.toUpperCase()}" berhasil diperbarui!`, 'success');
    } else {
      addPromoCode(promoPayload);
      showToast(`Voucher baru "${promoCodeInput.toUpperCase()}" berhasil ditambahkan!`, 'success');
    }

    setIsPromoModalOpen(false);
  };

  // Order Store State
  const { orders, setOrders, updateOrderStatus, deleteOrder } = useOrderStore();
  const [orderSearch, setOrderSearch] = useState('');
  const [orderTypeFilter, setOrderTypeFilter] = useState<'semua' | 'checkout' | 'hajatan'>('semua');
  const [orderStatusFilter, setOrderStatusFilter] = useState<string>('semua');

  const handleUpdateOrderStatus = async (id: string, type: 'checkout' | 'hajatan', status: OrderRecord['status']) => {
    updateOrderStatus(id, status);
    try {
      await adminUpdateOrderStatus(id, type, status);
    } catch (err) {
      console.warn('Gagal sync status order ke PostgreSQL backend:', err);
    }
  };

  const handleDeleteOrder = async (id: string, type: 'checkout' | 'hajatan') => {
    deleteOrder(id);
    try {
      await adminDeleteOrder(id, type);
    } catch (err) {
      console.warn('Gagal sync delete order ke PostgreSQL backend:', err);
    }
  };

  // Modals for viewing invoices in Admin
  const [selectedCheckoutInvoice, setSelectedCheckoutInvoice] = useState<InvoiceData | null>(null);
  const [selectedHajatanInvoice, setSelectedHajatanInvoice] = useState<HajatanInvoiceData | null>(null);

  const isHydrated = useHydrated();
  const { isClosed, closedNotice, setStoreStatus } = useStoreSettings();
  const [storeClosedState, setStoreClosedState] = useState(isClosed);
  const [closedNoticeInput, setClosedNoticeInput] = useState(closedNotice);
  const showToast = useToastStore((state) => state.showToast);

  const [prevIsClosed, setPrevIsClosed] = useState(isClosed);
  if (prevIsClosed !== isClosed) {
    setPrevIsClosed(isClosed);
    setStoreClosedState(isClosed);
    setClosedNoticeInput(closedNotice);
  }

  // OTP Countdown timer
  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (loginStep === 'otp' && otpCountdown > 0) {
      timer = setInterval(() => setOtpCountdown((c) => c - 1), 1000);
    }
    return () => clearInterval(timer);
  }, [loginStep, otpCountdown]);

  const handleSaveStoreStatus = (e: React.FormEvent) => {
    e.preventDefault();
    setStoreStatus(storeClosedState, closedNoticeInput);
    if (storeClosedState) {
      showToast('Status toko diubah ke LIBUR', 'warning');
    } else {
      showToast('Status toko diubah ke BUKA', 'success');
    }
  };

  // STEP 1: Request OTP
  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!identityInput.trim()) {
      showToast('Mohon masukkan Nomor HP / WA Admin!', 'warning');
      return;
    }

    if (pinInput.trim() !== ADMIN_PIN && pinInput.trim() !== 'admin123') {
      setPinError(true);
      showToast('PIN keamanan tidak valid. Silakan hubungi koordinator toko.', 'error');
      return;
    }

    setPinError(false);
    setOtpLoading(true);

    try {
      const res = await fetch('/api/admin/otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'request-otp',
          identity: identityInput.trim(),
          pin: pinInput.trim(),
        }),
      });

      const json = await res.json();
      if (json.success) {
        setLoginStep('otp');
        setOtpCountdown(300);
        setDevOtpCode(json.devCode);
        setWaUrl(json.waUrl);
        showToast(json.message, 'success');
      } else {
        showToast(json.error || 'Gagal meminta OTP', 'error');
      }
    } catch (err) {
      console.error('Failed to request OTP:', err);
      showToast('Gagal terhubung ke API OTP', 'error');
    } finally {
      setOtpLoading(false);
    }
  };

  // STEP 2: Verify OTP
  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!otpInput.trim() || otpInput.trim().length < 6) {
      showToast('Masukkan kode OTP 6-digit!', 'warning');
      return;
    }

    setOtpLoading(true);

    try {
      const res = await fetch('/api/admin/otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'verify-otp',
          identity: identityInput.trim(),
          otpCode: otpInput.trim(),
        }),
      });

      const json = await res.json();
      if (json.success) {
        setIsAuthenticated(true);
        sessionStorage.setItem('cahaya_admin_auth', 'true');
        if (json.token) {
          sessionStorage.setItem('cahaya_admin_jwt', json.token);
        }
        showToast('Verifikasi Nomor Telepon Berhasil! Selamat datang Admin.', 'success');
      } else {
        showToast(json.error || 'Kode OTP salah', 'error');
      }
    } catch (err) {
      console.error('Failed to verify OTP:', err);
      showToast('Gagal memverifikasi OTP', 'error');
    } finally {
      setOtpLoading(false);
    }
  };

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

  // Check auth session
  useEffect(() => {
    const sessionAuth = sessionStorage.getItem('cahaya_admin_auth');
    if (sessionAuth === 'true') {
      verifyAdminSession().then((isValid) => {
        setIsAuthenticated(isValid);
      });
    }
  }, []);

  // Fetch Products
  const fetchProducts = useCallback(async () => {
    setLoading(true);
    try {
      // 1. Prioritaskan ambil live dari PostgreSQL via Go Backend
      try {
        const backendProducts = await fetchProductsFromBackend();
        if (backendProducts && backendProducts.length > 0) {
          setProducts(backendProducts);
          localStorage.setItem('cahaya_admin_products', JSON.stringify(backendProducts));
          setLoading(false);
          return;
        }
      } catch {
        // Fallback jika backend belum jalan
      }

      const localData = localStorage.getItem('cahaya_admin_products');
      if (localData) {
        const parsed = JSON.parse(localData);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setProducts(parsed);
          setLoading(false);
          return;
        }
      }

      const res = await fetch('/api/products');
      const json = await res.json();
      if (json.success && Array.isArray(json.data)) {
        setProducts(json.data);
        localStorage.setItem('cahaya_admin_products', JSON.stringify(json.data));
      }
    } catch (err) {
      console.error('Failed to load products in admin:', err);
      showToast('Gagal memuat data produk', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    if (isAuthenticated) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      fetchProducts();

      // Sinkronisasi pesanan dari PostgreSQL Go backend
      adminFetchOrders()
        .then((backendOrders) => {
          if (backendOrders && backendOrders.length > 0) {
            setOrders(backendOrders);
          }
        })
        .catch(() => {
          loginAdminToBackend('admin', 'admin123')
            .then(() => adminFetchOrders())
            .then((backendOrders) => {
              if (backendOrders && backendOrders.length > 0) {
                setOrders(backendOrders);
              }
            })
            .catch(() => {
              // Mode offline: pesanan menggunakan data lokal
            });
        });
    }
  }, [isAuthenticated, fetchProducts, setOrders]);

  const handleLogout = () => {
    setIsAuthenticated(false);
    sessionStorage.removeItem('cahaya_admin_auth');
    sessionStorage.removeItem('cahaya_admin_jwt');
    setPinInput('');
    setOtpInput('');
    setLoginStep('credentials');
    showToast('Berhasil keluar dari Admin Panel', 'info');
  };

  const updateLocalStorage = (newProducts: Product[]) => {
    setProducts(newProducts);
    localStorage.setItem('cahaya_admin_products', JSON.stringify(newProducts));
  };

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
      slug: formData.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, ''),
      category: formData.category,
      categoryName,
      price: parseFloat(formData.price),
      originalPrice: formData.originalPrice ? parseFloat(formData.originalPrice) : undefined,
      stock: parseInt(formData.stock) || 0,
      unit: formData.unit.trim() || '250 gram',
      image: formData.image.trim() || 'https://images.unsplash.com/photo-1540420773420-3366772f4999?auto=format&fit=crop&w=800&q=80',
      description: formData.description.trim() || 'Produk berkualitas dari Cahaya Sayur AR.',
      origin: formData.origin.trim() || 'Lokal',
      featured: formData.featured,
      isNew: formData.isNew,
      rating: editingProduct ? editingProduct.rating : 5.0,
      reviewsCount: editingProduct ? editingProduct.reviewsCount : 1,
    };

    try {
      if (editingProduct) {
        const fullPayload: Product = { ...editingProduct, ...(payload as Product) };
        
        // Simpan ke PostgreSQL Backend
        await adminUpdateProduct(editingProduct.id, fullPayload);
        
        const updatedList = products.map((p) => (p.id === editingProduct.id ? fullPayload : p));
        updateLocalStorage(updatedList);
        showToast(`Produk "${payload.name}" berhasil diperbarui ke database!`, 'success');
      } else {
        // Simpan ke PostgreSQL Backend
        const created = await adminCreateProduct(payload);
        const newProduct = created || { ...(payload as Product), id: Date.now() };
        
        const updatedList = [newProduct, ...products];
        updateLocalStorage(updatedList);
        showToast(`Produk baru "${payload.name}" berhasil ditambahkan ke database!`, 'success');
      }
      setIsModalOpen(false);
    } catch (err) {
      console.error('Failed saving product:', err);
      if (editingProduct) {
        const fullPayload: Product = { ...editingProduct, ...(payload as Product) };
        const updatedList = products.map((p) => (p.id === editingProduct.id ? fullPayload : p));
        updateLocalStorage(updatedList);
        showToast(`Produk "${payload.name}" diperbarui di memori lokal!`, 'success');
      } else {
        const newProd: Product = { ...(payload as Product), id: Date.now() };
        const updatedList = [newProd, ...products];
        updateLocalStorage(updatedList);
        showToast(`Produk baru ditambahkan di memori lokal!`, 'success');
      }
      setIsModalOpen(false);
    }
  };

  // Delete Product
  const handleDeleteProduct = async (id: number, name: string) => {
    if (!confirm(`Apakah Anda yakin ingin menghapus produk "${name}"?`)) return;

    try {
      // Hapus dari PostgreSQL Backend
      await adminDeleteProduct(id);
    } catch (err) {
      console.error('Failed to delete via API:', err);
    }

    const updated = products.filter((p) => p.id !== id);
    updateLocalStorage(updated);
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

  // Filtered orders list for Admin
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
        return (
          o.id.toLowerCase().includes(q) ||
          name.toLowerCase().includes(q) ||
          wa.includes(q)
        );
      });
    }

    return result;
  }, [orders, orderTypeFilter, orderStatusFilter, orderSearch, isHydrated]);

  // Customer CRM List aggregation
  const customersList = useMemo(() => {
    if (!isHydrated) return [];
    const map = new Map<string, {
      name: string;
      whatsapp: string;
      address: string;
      subDistrict: string;
      orderCount: number;
      totalSpent: number;
      lastOrderDate: string;
    }>();

    orders.forEach((o) => {
      const name = o.checkoutData?.fullName || o.hajatanData?.fullName || 'Pelanggan';
      const rawWa = o.checkoutData?.whatsapp || o.hajatanData?.whatsapp || '';
      const waClean = rawWa.replace(/[^0-9]/g, '');
      if (!waClean) return;

      const spent = o.checkoutData?.grandTotal || 0;
      const addr = o.checkoutData?.address || o.hajatanData?.address || 'Wangon';
      const sub = o.checkoutData?.subDistrict || 'Wangon';
      const date = o.createdAt;

      const existing = map.get(waClean);
      if (existing) {
        existing.orderCount += 1;
        existing.totalSpent += spent;
      } else {
        map.set(waClean, {
          name,
          whatsapp: waClean,
          address: addr,
          subDistrict: sub,
          orderCount: 1,
          totalSpent: spent,
          lastOrderDate: date,
        });
      }
    });

    return Array.from(map.values());
  }, [orders, isHydrated]);

  const filteredCustomers = useMemo(() => {
    if (!customerSearch.trim()) return customersList;
    const q = customerSearch.toLowerCase().trim();
    return customersList.filter(
      (c) => c.name.toLowerCase().includes(q) || c.whatsapp.includes(q) || c.address.toLowerCase().includes(q)
    );
  }, [customersList, customerSearch]);

  const handleExportCustomersCSV = () => {
    let csv = 'Nama Lengkap,Nomor WhatsApp,Alamat,Kecamatan,Jumlah Pesanan,Total Belanja (Rp),Pesanan Terakhir\n';
    customersList.forEach((c) => {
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

  const totalStock = useMemo(() => products.reduce((sum, p) => sum + (p.stock || 0), 0), [products]);
  const featuredCount = useMemo(() => products.filter((p) => p.featured).length, [products]);
  const avgPrice = useMemo(() => (products.length > 0 ? Math.round(products.reduce((sum, p) => sum + p.price, 0) / products.length) : 0), [products]);

  const pendingOrdersCount = useMemo(() => (isHydrated ? orders.filter((o) => o.status === 'PENDING').length : 0), [orders, isHydrated]);

  const formatRupiah = (val: number) => {
    return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(val);
  };

  // Open Invoice Modal for an order record
  const handleViewInvoice = (record: OrderRecord) => {
    if (record.type === 'checkout' && record.checkoutData) {
      setSelectedCheckoutInvoice(record.checkoutData);
    } else if (record.type === 'hajatan' && record.hajatanData) {
      setSelectedHajatanInvoice(record.hajatanData);
    }
  };

  // LOGIN MODAL
  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center p-4">
        <div className="bg-slate-800 border border-slate-700 rounded-3xl p-6 sm:p-8 max-w-md w-full shadow-2xl space-y-6">
          
          <div className="text-center space-y-3">
            <div className="w-16 h-16 bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 rounded-2xl flex items-center justify-center mx-auto shadow-lg">
              <ShieldCheck className="w-9 h-9" />
            </div>
            <h1 className="text-2xl font-black text-white">Admin Panel Cahaya Sayur</h1>
            <p className="text-slate-400 text-xs leading-relaxed">
              Verifikasi 2-Langkah: Keamanan Tingkat Tinggi dengan Nomor HP / WA &amp; OTP 6-Digit.
            </p>
          </div>

          {customer && (
            <div className="bg-amber-950/60 border border-amber-800/80 rounded-2xl p-4 text-xs text-amber-200 space-y-2.5">
              <div className="flex items-center gap-2 font-bold text-amber-300">
                <Users className="w-4 h-4 shrink-0 text-amber-400" />
                <span>Sesi Akun Pembeli Aktif</span>
                <span className="ml-auto px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-amber-500/20 text-amber-300 border border-amber-500/40">
                  Role: Customer
                </span>
              </div>
              <p className="leading-relaxed">
                Anda saat ini masuk sebagai <strong>{customer.fullName}</strong> ({customer.email || customer.phone || 'Akun Pembeli'}).
              </p>
              <p className="text-[11px] text-amber-300/80">
                Halaman ini adalah <strong>Area Khusus Pengelola &amp; Admin Toko</strong>. Untuk mengelola produk dan pesanan, silakan verifikasi dengan Nomor HP &amp; PIN Pengelola Toko.
              </p>
              <div className="pt-1 flex items-center justify-between gap-2 border-t border-amber-800/50">
                <Link
                  href="/"
                  className="inline-flex items-center gap-1.5 text-emerald-400 font-bold hover:underline"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Kembali Belanja</span>
                </Link>
                <button
                  type="button"
                  onClick={() => logoutCustomer()}
                  className="text-amber-400/80 hover:text-amber-300 underline font-medium text-[11px] cursor-pointer"
                >
                  Keluar Akun Pembeli
                </button>
              </div>
            </div>
          )}

          {loginStep === 'credentials' ? (
            /* STEP 1: PHONE/WA & PIN INPUT */
            <form onSubmit={handleRequestOtp} className="space-y-4 pt-2">
              <div>
                <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-2">
                  Nomor HP / WhatsApp Admin *
                </label>
                <div className="relative">
                  <input
                    type="text"
                    required
                    value={identityInput}
                    onChange={(e) => setIdentityInput(e.target.value)}
                    placeholder="Masukkan Nomor HP / WhatsApp Terdaftar"
                    className="w-full bg-slate-900 border border-slate-700 text-white rounded-xl pl-10 pr-4 py-3 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                  <PhoneCall className="w-4 h-4 text-emerald-400 absolute left-3.5 top-3.5" />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-2">
                  PIN Keamanan *
                </label>
                <div className="relative">
                  <input
                    type="password"
                    required
                    value={pinInput}
                    onChange={(e) => setPinInput(e.target.value)}
                    placeholder="Masukkan PIN Keamanan Petugas"
                    className={`w-full bg-slate-900 border text-white text-center text-lg tracking-widest font-mono rounded-xl px-4 py-3 focus:outline-none focus:ring-2 ${
                      pinError ? 'border-rose-500 focus:ring-rose-500' : 'border-slate-700 focus:ring-emerald-500'
                    }`}
                  />
                  <Lock className="w-5 h-5 text-slate-500 absolute left-3 top-3.5" />
                </div>
                {pinError && <p className="text-rose-400 text-xs mt-1 font-semibold text-center">PIN keamanan tidak valid. Silakan hubungi koordinator toko.</p>}
              </div>

              <button
                type="submit"
                disabled={otpLoading}
                className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold py-3.5 rounded-xl shadow-lg shadow-emerald-600/30 transition-all cursor-pointer flex items-center justify-center gap-2 text-sm disabled:bg-slate-700"
              >
                <Key className="w-4 h-4" />
                <span>{otpLoading ? 'Mengirim Kode OTP...' : 'Minta Kode OTP WA / HP ➔'}</span>
              </button>
            </form>
          ) : (
            /* STEP 2: ENTER OTP CODE */
            <form onSubmit={handleVerifyOtp} className="space-y-4 pt-2 animate-in fade-in duration-200">
              <div className="bg-emerald-950/60 border border-emerald-800/80 rounded-2xl p-4 text-center space-y-1">
                <div className="text-xs text-emerald-300 font-medium">Kode OTP dikirimkan ke Nomor HP / WA:</div>
                <div className="text-sm font-bold text-white font-mono">{identityInput}</div>
              </div>

              {waUrl && (
                <a
                  href={waUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-bold py-2.5 px-4 rounded-xl text-xs flex items-center justify-center gap-2 shadow-md transition-all cursor-pointer"
                >
                  <PhoneCall className="w-4 h-4" />
                  <span>📱 Terima / Buka Kode OTP di WhatsApp</span>
                </a>
              )}

              {process.env.NODE_ENV === 'development' && devOtpCode && (
                <div className="bg-amber-950/80 border border-amber-700/80 rounded-xl p-3 text-center text-xs text-amber-200 space-y-1">
                  <div className="font-bold uppercase tracking-wider text-[10px] text-amber-400">Mode Pengujian Lokal (Dev):</div>
                  <div className="font-mono text-2xl font-black text-amber-300 tracking-widest select-all">{devOtpCode}</div>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-2 text-center">
                  Masukkan Kode OTP 6-Digit
                </label>
                <input
                  type="text"
                  maxLength={6}
                  value={otpInput}
                  onChange={(e) => setOtpInput(e.target.value)}
                  placeholder="123456"
                  className="w-full bg-slate-900 border border-emerald-500/50 text-emerald-400 text-center text-2xl font-mono tracking-widest font-black rounded-xl px-4 py-3 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  autoFocus
                />
                <div className="flex items-center justify-between text-xs text-slate-400 mt-2 font-medium">
                  <span>Masa Berlaku: <strong className="text-amber-400 font-mono">{Math.floor(otpCountdown / 60)}:{(otpCountdown % 60).toString().padStart(2, '0')}</strong></span>
                  <button
                    type="button"
                    onClick={handleRequestOtp}
                    className="text-emerald-400 font-bold hover:underline cursor-pointer"
                  >
                    Kirim Ulang OTP
                  </button>
                </div>
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setLoginStep('credentials')}
                  className="w-1/3 bg-slate-700 hover:bg-slate-600 text-slate-200 font-bold py-3 rounded-xl text-xs transition-colors cursor-pointer"
                >
                  Kembali
                </button>
                <button
                  type="submit"
                  disabled={otpLoading}
                  className="w-2/3 bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold py-3 rounded-xl shadow-lg shadow-emerald-600/30 transition-all cursor-pointer flex items-center justify-center gap-2 text-sm disabled:bg-slate-700"
                >
                  <Check className="w-4 h-4" />
                  <span>{otpLoading ? 'Memeriksa...' : 'Verifikasi OTP'}</span>
                </button>
              </div>
            </form>
          )}

          <div className="text-center pt-2 border-t border-slate-700/60">
            <Link href="/" className="text-xs font-bold text-emerald-400 hover:underline inline-flex items-center gap-1">
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Kembali ke Halaman Toko</span>
            </Link>
          </div>

        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 pb-20">
      
      {/* Top Header */}
      <header className="bg-slate-800 border-b border-slate-700/80 sticky top-0 z-20 backdrop-blur-md bg-slate-800/90">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-400 flex items-center justify-center font-bold">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div>
              <h1 className="font-extrabold text-lg sm:text-xl text-white">Dashboard Admin</h1>
              <p className="text-xs text-slate-400">Pengelolaan Produk &amp; Nota Pesanan Realtime</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden lg:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-semibold">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              <span>Hak Akses: <strong className="text-white">Administrator Toko</strong></span>
            </div>
            <Link
              href="/"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-700 hover:bg-slate-600 text-xs font-bold text-slate-200 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Lihat Toko</span>
            </Link>
            <button
              onClick={handleLogout}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-500/20 border border-rose-500/30 text-rose-400 hover:bg-rose-500 hover:text-white text-xs font-bold transition-all cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>Keluar</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        
        {/* STORE OPERATIONAL STATUS SETTINGS CARD */}
        <div className={`rounded-3xl p-6 border shadow-lg transition-all ${
          storeClosedState 
            ? 'bg-rose-950/40 border-rose-800/80 text-rose-100' 
            : 'bg-slate-800/90 border-slate-700/80 text-white'
        }`}>
          <form onSubmit={handleSaveStoreStatus} className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-700/60 pb-4">
              <div className="flex items-center gap-3">
                <div className={`w-12 h-12 rounded-2xl flex items-center justify-center font-bold ${
                  storeClosedState ? 'bg-rose-500 text-white' : 'bg-emerald-500 text-white'
                }`}>
                  <Power className="w-6 h-6" />
                </div>
                <div>
                  <h2 className="text-lg font-black text-white flex items-center gap-2">
                    <span>Status Operasional Toko:</span>
                    <span className={`px-2.5 py-0.5 rounded-lg text-xs font-black uppercase ${
                      storeClosedState ? 'bg-rose-500 text-white' : 'bg-emerald-500 text-white'
                    }`}>
                      {storeClosedState ? '🔴 SEDANG LIBUR' : '🟢 TOKO BUKA'}
                    </span>
                  </h2>
                  <p className="text-xs text-slate-300 mt-0.5">
                    Aktifkan mode libur untuk menampilkan pengumuman toko libur di seluruh website.
                  </p>
                </div>
              </div>

              {/* Status Toggle Buttons */}
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setStoreClosedState(false)}
                  className={`px-4 py-2 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
                    !storeClosedState
                      ? 'bg-emerald-500 text-white shadow-lg shadow-emerald-500/30'
                      : 'bg-slate-700 text-slate-400 hover:bg-slate-600'
                  }`}
                >
                  🟢 Buka Toko
                </button>
                <button
                  type="button"
                  onClick={() => setStoreClosedState(true)}
                  className={`px-4 py-2 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
                    storeClosedState
                      ? 'bg-rose-500 text-white shadow-lg shadow-rose-500/30'
                      : 'bg-slate-700 text-slate-400 hover:bg-slate-600'
                  }`}
                >
                  🔴 Toko Libur
                </button>
              </div>
            </div>

            {/* Notice Input */}
            {storeClosedState && (
              <div className="space-y-2 pt-1 animate-in fade-in duration-200">
                <label className="block text-xs font-bold text-rose-200 uppercase tracking-wider">
                  Pesan Pengumuman Libur (Tampil di Seluruh Halaman Pembeli):
                </label>
                <textarea
                  value={closedNoticeInput}
                  onChange={(e) => setClosedNoticeInput(e.target.value)}
                  rows={2}
                  placeholder="Tuliskan pesan libur, contoh: Toko sedang libur panen sampai hari Senin..."
                  className="w-full bg-slate-900 border border-rose-800/80 text-white rounded-xl p-3 text-xs font-medium focus:ring-2 focus:ring-rose-500 focus:outline-none"
                />
              </div>
            )}

            <div className="flex justify-end pt-1">
              <button
                type="submit"
                className="bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold px-5 py-2.5 rounded-xl text-xs flex items-center gap-2 shadow-md shadow-emerald-600/30 transition-all cursor-pointer"
              >
                <Check className="w-4 h-4" />
                <span>Simpan Status Toko</span>
              </button>
            </div>
          </form>
        </div>

        {/* MAIN SECTION TABS SWITCHER */}
        <div className="flex items-center gap-3 border-b border-slate-700 pb-4">
          <button
            onClick={() => setActiveTab('products')}
            className={`px-5 py-3 rounded-2xl text-xs font-extrabold flex items-center gap-2.5 transition-all cursor-pointer ${
              activeTab === 'products'
                ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/30 scale-105'
                : 'bg-slate-800 text-slate-400 hover:bg-slate-700 hover:text-white'
            }`}
          >
            <Package className="w-4 h-4" />
            <span>Katalog Produk ({products.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('orders')}
            className={`px-5 py-3 rounded-2xl text-xs font-extrabold flex items-center gap-2.5 transition-all cursor-pointer relative ${
              activeTab === 'orders'
                ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/30 scale-105'
                : 'bg-slate-800 text-slate-400 hover:bg-slate-700 hover:text-white'
            }`}
          >
            <FileText className="w-4 h-4" />
            <span>Daftar Pesanan &amp; Nota Masuk ({isHydrated ? orders.length : 0})</span>
            {pendingOrdersCount > 0 && (
              <span className="w-5 h-5 bg-amber-400 text-slate-950 font-black text-[10px] rounded-full flex items-center justify-center animate-pulse">
                {pendingOrdersCount}
              </span>
            )}
          </button>

          <button
            onClick={() => setActiveTab('promos')}
            className={`px-5 py-3 rounded-2xl text-xs font-extrabold flex items-center gap-2.5 transition-all cursor-pointer ${
              activeTab === 'promos'
                ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/30 scale-105'
                : 'bg-slate-800 text-slate-400 hover:bg-slate-700 hover:text-white'
            }`}
          >
            <Tag className="w-4 h-4" />
            <span>Voucher &amp; Promo ({promos.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('customers')}
            className={`px-5 py-3 rounded-2xl text-xs font-extrabold flex items-center gap-2.5 transition-all cursor-pointer ${
              activeTab === 'customers'
                ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/30 scale-105'
                : 'bg-slate-800 text-slate-400 hover:bg-slate-700 hover:text-white'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>Data Pelanggan ({customersList.length})</span>
          </button>

          <button
            onClick={() => setActiveTab('partners')}
            className={`px-5 py-3 rounded-2xl text-xs font-extrabold flex items-center gap-2.5 transition-all cursor-pointer ${
              activeTab === 'partners'
                ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/30 scale-105'
                : 'bg-slate-800 text-slate-400 hover:bg-slate-700 hover:text-white'
            }`}
          >
            <Handshake className="w-4 h-4" />
            <span>Kelola Mitra Kami ({partners.length})</span>
          </button>

          <button
            onClick={() => {
              setActiveTab('reports');
              loadDailyReport();
            }}
            className={`px-5 py-3 rounded-2xl text-xs font-extrabold flex items-center gap-2.5 transition-all cursor-pointer ${
              activeTab === 'reports'
                ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/30 scale-105'
                : 'bg-slate-800 text-slate-400 hover:bg-slate-700 hover:text-white'
            }`}
          >
            <MessageSquare className="w-4 h-4 text-emerald-400" />
            <span>Rekap WA &amp; Tutup Buku (00:00)</span>
          </button>
        </div>

        {/* TAB 1: PRODUCT CATALOG MANAGEMENT */}
        {activeTab === 'products' && (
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
                <div className="text-[11px] text-amber-400 font-semibold">Unit siap dipanen/jual</div>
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
                    <option key={cat.id} value={cat.slug}>{cat.name}</option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <button
                  onClick={() => openModal()}
                  className="bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold px-4 py-2 rounded-xl text-xs flex items-center gap-1.5 shadow-md shadow-emerald-600/30 transition-all cursor-pointer"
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
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-900/80 text-slate-300 uppercase font-extrabold border-b border-slate-700/80">
                      <tr>
                        <th className="py-3.5 px-4">Produk</th>
                        <th className="py-3.5 px-4">Kategori</th>
                        <th className="py-3.5 px-4">Harga Jual</th>
                        <th className="py-3.5 px-4">Stok</th>
                        <th className="py-3.5 px-4 text-center">Status</th>
                        <th className="py-3.5 px-4 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-700/60 text-slate-200 font-medium">
                      {filteredProducts.map((p) => (
                        <tr key={p.id} className="hover:bg-slate-700/30 transition-colors">
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-3">
                              <div className="w-10 h-10 rounded-xl overflow-hidden bg-slate-900 shrink-0 border border-slate-700 relative">
                                <Image src={p.image} alt={p.name} fill sizes="40px" className="object-cover" />
                              </div>
                              <div>
                                <div className="font-bold text-white text-sm">{p.name}</div>
                                <div className="text-[11px] text-slate-400">{p.unit} &bull; {p.origin || 'Lokal'}</div>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            <span className="bg-slate-700 text-slate-200 px-2.5 py-1 rounded-lg text-[11px] font-semibold">
                              {p.categoryName}
                            </span>
                          </td>
                          <td className="py-3 px-4">
                            <div className="font-bold text-emerald-400 text-sm">{formatRupiah(p.price)}</div>
                            {p.originalPrice && (
                              <div className="text-[10px] text-slate-500 line-through">{formatRupiah(p.originalPrice)}</div>
                            )}
                          </td>
                          <td className="py-3 px-4">
                            <span className={`font-bold ${p.stock < 10 ? 'text-rose-400' : 'text-slate-200'}`}>
                              {p.stock} unit
                            </span>
                          </td>
                          <td className="py-3 px-4 text-center">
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
                          <td className="py-3 px-4 text-right">
                            <div className="flex items-center justify-end gap-2">
                              <button
                                onClick={() => openModal(p)}
                                className="p-2 bg-slate-700 hover:bg-emerald-600 text-slate-200 hover:text-white rounded-xl transition-colors cursor-pointer"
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
        )}

        {/* TAB 2: CUSTOMER ORDERS & HAJATAN INVOICES MANAGEMENT */}
        {activeTab === 'orders' && (
          <div className="space-y-6">
            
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
              </div>
            </div>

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
                  <div className="text-slate-500 text-xs">Pesanan dari pembeli atau request hajatan baru akan otomatis muncul di sini.</div>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-900/80 text-slate-300 uppercase font-extrabold border-b border-slate-700/80">
                      <tr>
                        <th className="py-3.5 px-4">No. Referensi / Tipe</th>
                        <th className="py-3.5 px-4">Tanggal &amp; Pemesan</th>
                        <th className="py-3.5 px-4">Ringkasan Items / Acara</th>
                        <th className="py-3.5 px-4">Total / Budget</th>
                        <th className="py-3.5 px-4 text-center">Status Pesanan</th>
                        <th className="py-3.5 px-4 text-right">Aksi Nota</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-700/60 text-slate-200 font-medium">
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
                          <tr key={ord.id} className="hover:bg-slate-700/30 transition-colors">
                            <td className="py-3 px-4">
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

                            <td className="py-3 px-4">
                              <div className="font-bold text-white">{name || 'Pelanggan'}</div>
                              <div className="text-[11px] text-slate-400">WA: {wa}</div>
                              <div className="text-[10px] text-slate-500">{ord.createdAt}</div>
                            </td>

                            <td className="py-3 px-4">
                              <div className="font-semibold text-slate-200">{summary}</div>
                              <div className="text-[10px] text-slate-400 line-clamp-1">
                                {isHajatan ? ord.hajatanData?.address : ord.checkoutData?.shippingZoneName}
                              </div>
                            </td>

                            <td className="py-3 px-4">
                              <div className="font-black text-emerald-400 text-sm">{totalStr}</div>
                            </td>

                            <td className="py-3 px-4 text-center">
                              <select
                                value={ord.status}
                                onChange={(e) => handleUpdateOrderStatus(ord.id, ord.type, e.target.value as 'PENDING' | 'DIPROSES' | 'SELESAI' | 'DIBATALKAN')}
                                className={`px-2.5 py-1 rounded-xl text-xs font-black uppercase border cursor-pointer ${
                                  ord.status === 'SELESAI'
                                    ? 'bg-emerald-950 text-emerald-300 border-emerald-700'
                                    : ord.status === 'DIPROSES'
                                    ? 'bg-blue-950 text-blue-300 border-blue-700'
                                    : ord.status === 'DIBATALKAN'
                                    ? 'bg-rose-950 text-rose-300 border-rose-700'
                                    : 'bg-amber-950 text-amber-300 border-amber-700'
                                }`}
                              >
                                <option value="PENDING">PENDING</option>
                                <option value="DIPROSES">DIPROSES</option>
                                <option value="SELESAI">SELESAI</option>
                                <option value="DIBATALKAN">DIBATALKAN</option>
                              </select>
                            </td>

                            <td className="py-3 px-4 text-right">
                              <div className="flex items-center justify-end gap-2">
                                <button
                                  onClick={() => handleViewInvoice(ord)}
                                  className="bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold px-3 py-1.5 rounded-xl text-xs flex items-center gap-1.5 shadow-sm transition-all cursor-pointer"
                                  title="Lihat & Cetak Nota Resmi"
                                >
                                  <Eye className="w-3.5 h-3.5" />
                                  <span>Lihat Nota</span>
                                </button>

                                <a
                                  href={`https://wa.me/62${wa?.replace(/^0/, '')}?text=${encodeURIComponent(
                                    `Halo Kak ${name}! Kami dari Admin Cahaya Sayur AR ingin mengonfirmasi pesanan/request nota Anda (${ord.id}).`
                                  )}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="p-2 bg-slate-700 hover:bg-emerald-600 text-slate-200 hover:text-white rounded-xl transition-colors cursor-pointer"
                                  title="Hubungi via WhatsApp"
                                >
                                  <PhoneCall className="w-3.5 h-3.5" />
                                </a>

                                <button
                                  onClick={() => {
                                    if (confirm(`Hapus data pesanan ${ord.id}?`)) {
                                      handleDeleteOrder(ord.id, ord.type);
                                      showToast(`Pesanan ${ord.id} dihapus.`, 'info');
                                    }
                                  }}
                                  className="p-2 bg-slate-700 hover:bg-rose-600 text-slate-200 hover:text-white rounded-xl transition-colors cursor-pointer"
                                  title="Hapus Pesanan"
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
        )}

        {/* TAB 3: VOUCHER & PROMO CODE MANAGEMENT */}
        {activeTab === 'promos' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-800 p-6 rounded-3xl border border-slate-700 shadow-md">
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
                className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold px-4 py-3 rounded-2xl shadow-lg shadow-emerald-600/30 flex items-center justify-center gap-2 cursor-pointer transition-all shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span>Tambah Voucher Baru</span>
              </button>
            </div>

            {/* Promo Cards Grid */}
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
                            🎯 Khusus Produk: {promo.applicableProductName || 'Spesifik'}
                          </span>
                        ) : promo.applicableScope === 'category' ? (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold bg-indigo-950 text-indigo-300 border border-indigo-700 px-2.5 py-0.5 rounded-full">
                            🏷️ Khusus Kategori: {promo.applicableCategory}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold bg-slate-700 text-slate-300 border border-slate-600 px-2.5 py-0.5 rounded-full">
                            🌐 Berlaku Semua Produk
                          </span>
                        )}
                      </div>
                    </div>

                    <button
                      onClick={() => {
                        togglePromoStatus(promo.id);
                        showToast(`Status voucher "${promo.code}" diubah.`, 'info');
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
                        {promo.discountType === 'percentage' ? `${promo.discountValue}%` : formatRupiah(promo.discountValue)}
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
                      onClick={() => {
                        if (confirm(`Hapus voucher "${promo.code}"?`)) {
                          deletePromoCode(promo.id);
                          showToast(`Voucher "${promo.code}" dihapus.`, 'info');
                        }
                      }}
                      className="p-2 bg-rose-500/20 hover:bg-rose-600 text-rose-300 hover:text-white rounded-xl text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Hapus</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

      </main>

      {/* Promo Add/Edit Modal */}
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
                <label className="block text-xs font-bold text-slate-300 uppercase mb-1">Cakupan Berlaku Voucher *</label>
                <select
                  value={promoScopeInput}
                  onChange={(e) => setPromoScopeInput(e.target.value as 'all' | 'category' | 'product')}
                  className="w-full bg-slate-900 border border-slate-700 text-slate-200 rounded-xl px-3 py-2.5 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
                >
                  <option value="all">🌐 Berlaku Semua Produk (Umum)</option>
                  <option value="product">🎯 Khusus Produk / Barang Tertentu</option>
                  <option value="category">🏷️ Khusus Kategori Produk</option>
                </select>
              </div>

              {/* Specific Product Picker */}
              {promoScopeInput === 'product' && (
                <div className="bg-slate-900 p-3.5 rounded-2xl border border-slate-700 space-y-1.5 animate-in fade-in duration-200">
                  <label className="block text-xs font-bold text-teal-300 uppercase">Pilih Produk Spesifik Target *</label>
                  <select
                    value={promoProductIdInput}
                    onChange={(e) => setPromoProductIdInput(Number(e.target.value))}
                    className="w-full bg-slate-800 border border-slate-700 text-white rounded-xl px-3 py-2.5 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
                  >
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.categoryName}) - Rp {p.price.toLocaleString('id-ID')}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Specific Category Picker */}
              {promoScopeInput === 'category' && (
                <div className="bg-slate-900 p-3.5 rounded-2xl border border-slate-700 space-y-1.5 animate-in fade-in duration-200">
                  <label className="block text-xs font-bold text-indigo-300 uppercase">Pilih Kategori Produk Target *</label>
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
                <label className="block text-xs font-bold text-slate-300 uppercase mb-1">Minimal Belanja Subtotal (Rp)</label>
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
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs rounded-xl shadow-lg shadow-emerald-600/30 transition-all cursor-pointer"
                >
                  {editingPromo ? 'Simpan Perubahan' : 'Tambah Voucher'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* TAB 4: DATA PELANGGAN (CRM) */}
      {activeTab === 'customers' && (
        <div className="space-y-6">
          {/* STATS OVERVIEW CARDS */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-slate-800/90 border border-slate-700/80 rounded-2xl p-5 space-y-1 shadow-sm">
              <div className="flex items-center justify-between text-slate-400 text-xs font-bold">
                <span>Total Pelanggan Terdata</span>
                <Users className="w-4 h-4 text-emerald-400" />
              </div>
              <div className="text-2xl font-black text-white">{customersList.length} Pemesan</div>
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
                  className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs py-2.5 px-4 rounded-xl shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer"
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
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-900/80 text-slate-400 font-extrabold border-b border-slate-700 uppercase tracking-wider text-[10px]">
                      <th className="p-4">Pelanggan</th>
                      <th className="p-4">Nomor WhatsApp</th>
                      <th className="p-4">Alamat &amp; Area</th>
                      <th className="p-4">Frekuensi Order</th>
                      <th className="p-4">Total Belanja (Rp)</th>
                      <th className="p-4 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-700/60 font-medium text-slate-300">
                    {filteredCustomers.map((c, idx) => {
                      const waLink = `https://wa.me/62${c.whatsapp.replace(/^0/, '')}?text=${encodeURIComponent(
                        `Halo Kak ${c.name}! Terima kasih telah belanja di Cahaya Sayur AR Wangon 🥬. Ada stok sayur & bumbu segar pilihan hari ini. Apakah ada kebutuhan dapur yang bisa kami bantu?`
                      )}`;

                      return (
                        <tr key={idx} className="hover:bg-slate-700/40 transition-colors">
                          <td className="p-4">
                            <div className="font-bold text-white text-sm">{c.name}</div>
                            <div className="text-[10px] text-slate-400">Terakhir: {c.lastOrderDate}</div>
                          </td>
                          <td className="p-4 font-mono font-bold text-emerald-400">
                            {c.whatsapp}
                          </td>
                          <td className="p-4">
                            <div className="text-slate-200">{c.address}</div>
                            <div className="text-[10px] text-emerald-400 font-semibold">{c.subDistrict}</div>
                          </td>
                          <td className="p-4">
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-950 text-emerald-300 border border-emerald-800 font-bold text-[11px]">
                              {c.orderCount}x Pesanan
                            </span>
                          </td>
                          <td className="p-4 font-bold text-white text-sm">
                            {c.totalSpent > 0 ? formatRupiah(c.totalSpent) : 'Request Borongan'}
                          </td>
                          <td className="p-4 text-right">
                            <a
                              href={waLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs shadow-md transition-all"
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
      )}

      {/* TAB 5: PARTNERS MANAGEMENT */}
      {activeTab === 'partners' && (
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
                className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold px-4 py-2.5 rounded-xl shadow-md transition-all flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span>Tambah Mitra Baru</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {partners.map((partner) => (
                <div key={partner.id} className="bg-slate-900 border border-slate-700/80 rounded-2xl p-5 space-y-3 flex flex-col justify-between">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-extrabold uppercase px-2.5 py-0.5 rounded-full bg-emerald-950 text-emerald-300 border border-emerald-800">
                        {partner.category}
                      </span>
                    </div>
                    <h3 className="font-extrabold text-white text-base">{partner.name}</h3>
                    <p className="text-xs text-slate-400 leading-relaxed">{partner.description || 'Tidak ada deskripsi'}</p>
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
                      onClick={() => {
                        if (confirm(`Hapus mitra "${partner.name}"?`)) {
                          deletePartner(partner.id);
                          showToast(`Mitra "${partner.name}" dihapus.`, 'info');
                        }
                      }}
                      className="p-2 bg-rose-500/20 hover:bg-rose-600 text-rose-300 hover:text-white rounded-xl text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1"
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
      )}

      {/* TAB 6: LAPORAN REKAP TUTUP BUKU & WHATSAPP */}
      {activeTab === 'reports' && (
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
                  Server Go di Docker otomatis mengirimkan rekapitulasi penjualan harian ke WhatsApp pemilik setiap tengah malam tanpa biaya langganan.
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
                  <div className="text-[11px] text-slate-400 font-bold uppercase">Status Jadwal Besok</div>
                  <div className="text-base font-black text-emerald-400">
                    {dailyReport.summary.tomorrowDeliveries?.length || 0} Antaran Subuh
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
                    className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black rounded-xl shadow-lg transition-all flex items-center gap-2 cursor-pointer disabled:bg-slate-700"
                  >
                    <Send className="w-4 h-4" />
                    <span>{sendingWA ? 'Mengirim...' : 'Kirim via Server (Auto)'}</span>
                  </button>

                  {dailyReport?.whatsAppWebUrl && (
                    <a
                      href={dailyReport.whatsAppWebUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-4 py-2.5 bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-black rounded-xl shadow-lg transition-all flex items-center gap-2 cursor-pointer"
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
      )}

      {/* Partner Add/Edit Modal */}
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
                  onChange={(e) => setPartnerCategoryInput(e.target.value as 'Pemasok / Supplier' | 'Warung & Resto' | 'Catering & Hajatan')}
                  className="w-full bg-slate-900 border border-slate-700 text-white rounded-xl px-3 py-2.5 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
                >
                  <option value="Warung & Resto">Warung &amp; Resto</option>
                  <option value="Catering & Hajatan">Catering &amp; Hajatan</option>
                  <option value="Pemasok / Supplier">Pemasok / Supplier</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 uppercase mb-1">Deskripsi Singkat (Opsional)</label>
                <input
                  type="text"
                  value={partnerDescInput}
                  onChange={(e) => setPartnerDescInput(e.target.value)}
                  placeholder="Contoh: Pelanggan rutin sayuran harian Wangon"
                  className="w-full bg-slate-900 border border-slate-700 text-white rounded-xl px-4 py-2.5 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 uppercase mb-1">URL Logo Mitra (Opsional)</label>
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
                  className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs rounded-xl shadow-lg shadow-emerald-600/30 transition-all cursor-pointer flex items-center gap-1.5"
                >
                  <Check className="w-4 h-4" />
                  <span>Simpan Mitra</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Product Edit/Create Modal */}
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
                      <option key={c.id} value={c.slug}>{c.name}</option>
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
                  className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs rounded-xl shadow-lg shadow-emerald-600/30 transition-all cursor-pointer flex items-center gap-1.5"
                >
                  <Check className="w-4 h-4" />
                  <span>Simpan Produk</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Admin Invoice View Modals */}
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

    </div>
  );
}
