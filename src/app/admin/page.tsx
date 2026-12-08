'use client';

import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import Link from 'next/link';
import { Product } from '@/src/types/product';
import { useToastStore } from '@/src/store/toastStore';
import type { OrderRecord } from '@/src/types/order';
import { usePromoStore } from '@/src/store/promoStore';
import { useHydrated } from '@/src/hooks/useHydrated';
import { ShieldCheck, LogOut, Package, Tag, ArrowLeft, FileText, Users, Handshake, MessageSquare } from 'lucide-react';
import { usePartnerStore } from '@/src/store/partnerStore';
import {
  adminFetchOrders,
  adminFetchOrdersStamp,
  fetchProductsFromBackend,
  verifyAdminSession,
  logoutSession,
} from '@/src/services/api';
import AdminLogin from './_components/AdminLogin';
import StoreStatusForm from './_components/StoreStatusForm';
import DeliveryCutoffForm from './_components/DeliveryCutoffForm';
import ProductsTab from './_components/ProductsTab';
import OrdersTab from './_components/OrdersTab';
import PromosTab from './_components/PromosTab';
import CustomersTab from './_components/CustomersTab';
import PartnersTab from './_components/PartnersTab';
import ReportsTab from './_components/ReportsTab';
import { buildCustomers } from './_components/customers';
import { useIdleLogout } from '@/src/hooks/useIdleLogout';

const ADMIN_IDLE_MS = 30 * 60 * 1000; // sesi admin berakhir setelah 30 menit tanpa aktivitas

export default function AdminPage() {
  const showToast = useToastStore((state) => state.showToast);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  // Tab State: 'products' | 'orders' | 'promos' | 'customers' | 'partners' | 'reports'
  const [activeTab, setActiveTab] = useState<'products' | 'orders' | 'promos' | 'customers' | 'partners' | 'reports'>(
    'products',
  );

  // Pesanan dimuat dari server dan hanya disimpan di memori halaman (tidak di browser).
  const [orders, setOrders] = useState<OrderRecord[]>([]);

  const isHydrated = useHydrated();

  // Check auth session
  useEffect(() => {
    verifyAdminSession().then(setIsAuthenticated);
  }, []);

  // Fetch Products
  const fetchProducts = useCallback(async () => {
    setLoading(true);
    try {
      setProducts(await fetchProductsFromBackend());
    } catch (err) {
      console.error('Failed to load products in admin:', err);
      showToast('Gagal memuat data produk dari server', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  // ID pesanan yang sudah pernah dilihat; null = belum pernah memuat (muatan pertama tidak memicu notifikasi).
  const seenOrderIds = useRef<Set<string> | null>(null);
  // Cap perubahan pesanan pada unduhan terakhir; polling hanya mengunduh daftar penuh bila capnya berubah.
  const ordersStamp = useRef<string | null>(null);

  const refreshOrders = useCallback(
    async (background: boolean) => {
      try {
        const stamp = await adminFetchOrdersStamp();
        if (background && stamp === ordersStamp.current) return;
        const latest = (await adminFetchOrders()) || [];
        ordersStamp.current = stamp;
        const seen = seenOrderIds.current;
        if (seen) {
          const fresh = latest.filter((o) => !seen.has(o.id)).length;
          if (fresh > 0) showToast(`${fresh} pesanan baru masuk`, 'info');
        }
        seenOrderIds.current = new Set(latest.map((o) => o.id));
        setOrders(latest);
      } catch {
        // Gagal saat polling latar belakang tidak perlu mengganggu; muatan pertama diberi tahu.
        if (!background) showToast('Gagal memuat pesanan dari server', 'error');
      }
    },
    [showToast],
  );

  useEffect(() => {
    if (!isAuthenticated) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchProducts();
    void refreshOrders(false);

    // Pesanan baru masuk kapan saja: segarkan tiap 30 detik saat tab terlihat, dan saat tab kembali aktif.
    const tick = () => document.visibilityState === 'visible' && void refreshOrders(true);
    const timer = setInterval(tick, 30_000);
    document.addEventListener('visibilitychange', tick);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [isAuthenticated, fetchProducts, refreshOrders]);

  const handleLogout = () => {
    setIsAuthenticated(false);
    void logoutSession();
    showToast('Berhasil keluar dari Admin Panel', 'info');
  };

  useIdleLogout(
    isAuthenticated,
    ADMIN_IDLE_MS,
    useCallback(() => {
      setIsAuthenticated(false);
      void logoutSession(); // cabut sesi di server juga
      showToast('Sesi admin berakhir karena 30 menit tidak aktif. Silakan masuk lagi.', 'warning');
    }, [showToast]),
  );

  const customersList = useMemo(() => (isHydrated ? buildCustomers(orders) : []), [orders, isHydrated]);

  const pendingOrdersCount = useMemo(
    () => (isHydrated ? orders.filter((o) => o.status === 'PENDING').length : 0),
    [orders, isHydrated],
  );

  const promos = usePromoStore((state) => state.promos);
  const partners = usePartnerStore((state) => state.partners);

  if (!isAuthenticated) {
    return <AdminLogin onAuthenticated={() => setIsAuthenticated(true)} />;
  }

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 pb-20">
      {/* Top Header */}
      <header className="bg-slate-800/90 border-b border-slate-700/80 sticky top-0 z-30 backdrop-blur-md">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-400 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div className="min-w-0">
              <h1 className="font-bold text-base sm:text-xl text-white truncate">Dashboard Admin</h1>
              <p className="text-xs text-slate-400 truncate">Kelola produk, pesanan, promo, dan mitra toko</p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 p-2 sm:px-3 sm:py-2 rounded-xl bg-slate-700 hover:bg-slate-600 text-xs font-bold text-slate-200 transition-colors"
              title="Lihat Toko"
            >
              <ArrowLeft className="w-4 h-4" />
              <span className="hidden sm:inline">Lihat Toko</span>
            </Link>
            <button
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 p-2 sm:px-3 sm:py-2 rounded-xl bg-rose-600/20 border border-rose-500/30 text-rose-400 hover:bg-rose-600 hover:text-white text-xs font-bold transition-all cursor-pointer"
              title="Keluar"
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden sm:inline">Keluar</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-8 space-y-5 sm:space-y-8">
        <StoreStatusForm />
        <DeliveryCutoffForm />

        {/* NAVIGASI TAB: bisa digeser di layar kecil */}
        <nav
          aria-label="Menu admin"
          className="sticky top-[65px] z-20 -mx-4 sm:mx-0 px-4 sm:px-0 py-2 bg-slate-900/95 backdrop-blur-md"
        >
          <div className="flex gap-2 overflow-x-auto no-scrollbar">
            {(
              [
                { id: 'products', label: 'Produk', icon: Package, count: products.length, alert: 0 },
                {
                  id: 'orders',
                  label: 'Pesanan',
                  icon: FileText,
                  count: isHydrated ? orders.length : 0,
                  alert: pendingOrdersCount,
                },
                { id: 'promos', label: 'Promo', icon: Tag, count: promos.length, alert: 0 },
                { id: 'customers', label: 'Pelanggan', icon: Users, count: customersList.length, alert: 0 },
                { id: 'partners', label: 'Mitra', icon: Handshake, count: partners.length, alert: 0 },
                { id: 'reports', label: 'Rekap Harian', icon: MessageSquare, count: null, alert: 0 },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => {
                    setActiveTab(tab.id);
                  }}
                  aria-current={isActive ? 'page' : undefined}
                  className={`shrink-0 px-4 py-2.5 rounded-xl text-xs font-bold flex items-center gap-2 transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-emerald-700 text-white'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700 hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span>{tab.label}</span>
                  {tab.count !== null && (
                    <span
                      className={`px-1.5 py-0.5 rounded-md text-xs font-bold ${isActive ? 'bg-emerald-800/60' : 'bg-slate-700'}`}
                    >
                      {tab.count}
                    </span>
                  )}
                  {tab.alert > 0 && (
                    <span
                      className="min-w-5 h-5 px-1 bg-amber-400 text-slate-950 font-bold text-xs rounded-full flex items-center justify-center animate-pulse"
                      title="Pesanan menunggu"
                    >
                      {tab.alert}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </nav>

        {activeTab === 'products' && (
          <ProductsTab products={products} setProducts={setProducts} loading={loading} fetchProducts={fetchProducts} />
        )}
        {activeTab === 'orders' && <OrdersTab orders={orders} setOrders={setOrders} />}
        {activeTab === 'promos' && <PromosTab products={products} />}
        {activeTab === 'customers' && <CustomersTab orders={orders} customers={customersList} />}
        {activeTab === 'partners' && <PartnersTab />}
        {activeTab === 'reports' && <ReportsTab />}
      </main>
    </div>
  );
}
