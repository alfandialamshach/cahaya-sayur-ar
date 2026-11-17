'use client';

import { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname, useRouter } from 'next/navigation';
import { useCartStore } from '@/src/store/cartStore';
import { useFavoriteStore } from '@/src/store/favoritesStore';
import { useCustomerAuthStore } from '@/src/store/customerAuthStore';
import { useHydrated } from '@/src/hooks/useHydrated';
import { useStoreSettings } from '@/src/store/settingsStore';
import { 
  ShoppingBag, 
  Heart, 
  Search, 
  Menu, 
  X, 
  PhoneCall, 
  Sparkles,
  AlertTriangle,
  LogOut,
  ChevronDown,
  PackageCheck,
  User
} from 'lucide-react';

export default function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const isHydrated = useHydrated();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Pilih NILAInya (bukan fungsinya): fungsi tidak pernah berubah, sehingga badge tidak ikut diperbarui saat keranjang berubah.
  const cartCount = useCartStore((state) => state.getItemCount());
  const favorites = useFavoriteStore((state) => state.favorites);
  const { customer, isAuthenticated, logout } = useCustomerAuthStore();

  const itemCount = isHydrated ? cartCount : 0;
  const favoriteCount = isHydrated ? favorites.length : 0;
  const isCustomerLoggedIn = isHydrated && isAuthenticated && !!customer;

  // Tutup menu mobile, pencarian, dan dropdown saat pindah halaman
  const [prevPathname, setPrevPathname] = useState(pathname);
  if (prevPathname !== pathname) {
    setPrevPathname(pathname);
    setMobileMenuOpen(false);
    setSearchOpen(false);
    setUserDropdownOpen(false);
  }

  // Tutup dropdown jika klik di luar
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setUserDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Menu Navigasi Utama: Ringkas, Profesional & Tidak Duplikatif
  const navLinks = [
    { name: 'Beranda', href: '/' },
    { name: 'Katalog Produk', href: '/produk' },
    { name: 'Pesanan Hajatan', href: '/pesanan-hajatan' },
    { name: 'Lacak Pengiriman', href: '/lacak' },
    { name: 'Tentang Kami', href: '/tentang' },
  ];

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      router.push(`/produk?search=${encodeURIComponent(searchQuery.trim())}`);
      setSearchOpen(false);
    }
  };

  const { isClosed, closedNotice } = useStoreSettings();
  const storeIsClosed = isHydrated ? isClosed : false;

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-emerald-100 shadow-sm transition-all duration-200">
      
      {/* Store Closed Banner (Hanya muncul jika toko ditutup) */}
      {storeIsClosed && (
        <div className="bg-amber-500 text-slate-950 text-xs py-2 px-4 text-center font-bold flex items-center justify-center gap-2 border-b border-amber-600 shadow-inner">
          <AlertTriangle className="w-4 h-4 shrink-0 animate-bounce" />
          <span><strong>PENGUMUMAN TOKO LIBUR:</strong> {closedNotice || 'Toko sedang libur sementara.'}</span>
        </div>
      )}

      {/* Top Banner Promo & Layanan */}
      <div className="bg-emerald-800 text-emerald-50 text-xs py-1.5 px-4 text-center font-medium flex items-center justify-center gap-2">
        <Sparkles className="w-3.5 h-3.5 text-amber-300 animate-pulse shrink-0" />
        <span className="sm:hidden">Gratis Ongkir min. belanja Rp 50.000!</span>
        <span className="hidden sm:inline">Gratis Ongkir (Subsidi s/d Rp 10.000) Pembelian di Atas Rp 50.000! | Pesanan Borongan Hajatan Siap Antar!</span>
        <Link href="/pesanan-hajatan" className="underline hover:text-amber-200 font-semibold ml-1 hidden sm:inline">
          Request Hajatan &rarr;
        </Link>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 sm:h-20 gap-2">

          {/* Brand Logo */}
          <Link
            href="/"
            className="flex items-center group focus:outline-none focus:ring-2 focus:ring-emerald-500 rounded-lg p-1"
          >
            <Image
              src="/logo.png"
              alt="Cahaya Sayur AR"
              width={180}
              height={60}
              className="h-9 sm:h-14 w-auto object-contain group-hover:scale-105 transition-transform duration-200"
              priority
            />
          </Link>

          {/* Desktop Nav Links */}
          <nav aria-label="Navigasi utama" className="hidden md:flex items-center gap-1 lg:gap-2">
            {navLinks.map((link) => {
              const isActive = pathname === link.href || (link.href !== '/' && pathname.startsWith(link.href));
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`px-3 py-2 rounded-xl text-sm font-semibold transition-colors duration-150 ${
                    isActive
                      ? 'bg-emerald-50 text-emerald-700'
                      : 'text-slate-700 hover:text-emerald-700 hover:bg-slate-50'
                  }`}
                >
                  {link.name}
                </Link>
              );
            })}
          </nav>

          {/* Right Action Icons */}
          <div className="flex items-center gap-1 sm:gap-3">
            {/* Quick Search Button */}
            <button
              onClick={() => setSearchOpen(!searchOpen)}
              className="p-2 sm:p-2.5 rounded-xl text-slate-700 hover:text-emerald-700 hover:bg-emerald-50 transition-colors focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
              aria-label="Cari produk"
              title="Cari Produk"
            >
              <Search className="w-5 h-5" />
            </button>

            {/* Favorite Counter */}
            <Link
              href="/produk?favorite=true"
              className="relative p-2 sm:p-2.5 rounded-xl text-slate-700 hover:text-rose-600 hover:bg-rose-50 transition-colors focus:outline-none focus:ring-2 focus:ring-emerald-500"
              aria-label="Favorit"
              title="Produk Favorit"
            >
              <Heart className="w-5 h-5" />
              {favoriteCount > 0 && (
                <span className="absolute top-1.5 right-1.5 w-4 h-4 bg-rose-600 text-white text-[10px] font-bold rounded-full flex items-center justify-center animate-pulse">
                  {favoriteCount}
                </span>
              )}
            </Link>

            {/* Cart Counter Button */}
            <Link
              href="/keranjang"
              className="relative flex items-center gap-2 bg-emerald-700 hover:bg-emerald-800 text-white px-2.5 sm:px-3.5 py-2 sm:py-2.5 rounded-xl shadow-md shadow-emerald-600/20 transition-all duration-200 active:scale-95 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            >
              <ShoppingBag className="w-5 h-5" />
              <span className="font-bold text-sm sr-only lg:not-sr-only">Keranjang</span>
              {itemCount > 0 && (
                <span className="w-5 h-5 bg-white text-emerald-800 text-xs font-extrabold rounded-full flex items-center justify-center shadow-inner">
                  {itemCount}
                </span>
              )}
            </Link>

            {/* Customer Auth Profile or Login Button */}
            {isCustomerLoggedIn && customer ? (
              /* State 1: SUDAH LOGIN -> Profil & Dropdown Menu */
              <div className="relative" ref={dropdownRef}>
                <button
                  onClick={() => setUserDropdownOpen(!userDropdownOpen)}
                  className="flex items-center gap-2 p-1.5 sm:px-2.5 sm:py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 transition-colors cursor-pointer"
                  aria-label="Menu Pengguna"
                >
                  <div className="relative w-7 h-7 rounded-full overflow-hidden border border-emerald-400 bg-white">
                    {customer.avatar ? (
                      <Image
                        src={customer.avatar}
                        alt={customer.fullName}
                        width={28}
                        height={28}
                        className="object-cover w-full h-full"
                        unoptimized
                      />
                    ) : (
                      <div className="w-full h-full bg-emerald-700 text-white text-xs font-bold flex items-center justify-center">
                        {customer.fullName.charAt(0).toUpperCase()}
                      </div>
                    )}
                    <span className="absolute bottom-0 right-0 w-2 h-2 bg-emerald-500 border border-white rounded-full"></span>
                  </div>
                  <span className="text-xs font-bold text-emerald-950 hidden sm:inline max-w-[90px] truncate">
                    {customer.fullName.split(' ')[0]}
                  </span>
                  <ChevronDown className="w-3.5 h-3.5 text-emerald-700 hidden sm:inline" />
                </button>

                {/* Dropdown Menu */}
                {userDropdownOpen && (
                  <div className="absolute right-0 mt-2 w-64 bg-white rounded-2xl shadow-xl border border-slate-100 py-2 z-50 animate-in fade-in duration-150">
                    <div className="px-4 py-3 border-b border-slate-100">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 mb-0.5">
                        Akun Terverifikasi
                      </div>
                      <p className="text-sm font-bold text-slate-900 truncate">{customer.fullName}</p>
                      <p className="text-xs text-slate-500 truncate">{customer.email}</p>
                    </div>

                    <div className="py-1">
                      <Link
                        href="/pesanan-saya"
                        onClick={() => setUserDropdownOpen(false)}
                        className="flex items-center gap-2.5 px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-emerald-50 hover:text-emerald-800 transition-colors"
                      >
                        <PackageCheck className="w-4 h-4 text-emerald-700" />
                        <span>Pesanan Saya</span>
                      </Link>
                      <Link
                        href="/lacak"
                        onClick={() => setUserDropdownOpen(false)}
                        className="flex items-center gap-2.5 px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-emerald-50 hover:text-emerald-800 transition-colors"
                      >
                        <Search className="w-4 h-4 text-slate-500" />
                        <span>Lacak Pengiriman</span>
                      </Link>
                    </div>

                    <div className="pt-1 border-t border-slate-100">
                      <button
                        type="button"
                        onClick={() => {
                          logout();
                          setUserDropdownOpen(false);
                        }}
                        className="w-full flex items-center gap-2.5 px-4 py-2.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 transition-colors text-left cursor-pointer"
                      >
                        <LogOut className="w-4 h-4" />
                        <span>Keluar dari Akun</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              /* State 2: BELUM LOGIN -> Tombol Masuk Standar E-Commerce */
              <Link
                href="/login"
                className="flex items-center gap-1.5 bg-emerald-700 hover:bg-emerald-800 text-white px-2.5 sm:px-4 py-2 sm:py-2.5 rounded-xl text-xs font-bold transition-all shadow-sm hover:shadow cursor-pointer"
                title="Masuk ke Akun Pembeli"
              >
                <User className="w-4 h-4" />
                <span className="hidden sm:inline">Masuk</span>
              </Link>
            )}

            {/* Mobile Menu Button */}
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2 rounded-xl md:hidden text-slate-700 hover:bg-slate-100 transition-colors focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
              aria-label="Menu navigasi"
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>
      </div>

      {/* Expandable Search Input Bar */}
      {searchOpen && (
        <div className="border-t border-emerald-100 bg-emerald-50/70 p-4 transition-all duration-200">
          <div className="max-w-3xl mx-auto">
            <form onSubmit={handleSearchSubmit} className="relative flex items-center">
              <Search className="w-5 h-5 text-emerald-700 absolute left-3.5 pointer-events-none" />
              <input
                type="text"
                placeholder="Cari sayuran segar atau bumbu dapur..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                autoFocus
                className="w-full pl-11 pr-20 py-3 bg-white rounded-xl border border-emerald-200 text-base sm:text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 text-slate-900 shadow-sm"
              />
              <button
                type="submit"
                className="absolute right-2 px-4 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white font-medium text-xs rounded-lg transition-colors cursor-pointer"
              >
                Cari
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Mobile Drawer Menu */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-slate-100 bg-white px-4 pt-3 pb-6 space-y-2 shadow-lg max-h-[calc(100dvh-7rem)] overflow-y-auto">
          {/* Status Pelanggan di Menu Mobile */}
          <div className="p-3 bg-slate-50 rounded-2xl border border-slate-100 mb-2">
            {isCustomerLoggedIn && customer ? (
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-full overflow-hidden border border-emerald-500 bg-white shrink-0">
                    {customer.avatar ? (
                      <Image
                        src={customer.avatar}
                        alt={customer.fullName}
                        width={32}
                        height={32}
                        className="object-cover w-full h-full"
                        unoptimized
                      />
                    ) : (
                      <div className="w-full h-full bg-emerald-700 text-white text-xs font-bold flex items-center justify-center">
                        {customer.fullName.charAt(0).toUpperCase()}
                      </div>
                    )}
                  </div>
                  <div>
                    <p className="text-xs font-bold text-slate-900 leading-tight">{customer.fullName}</p>
                    <p className="text-[10px] text-emerald-700 font-medium">Akun Terverifikasi</p>
                  </div>
                </div>
                <button
                  onClick={() => {
                    logout();
                    setMobileMenuOpen(false);
                  }}
                  className="p-2 text-rose-500 hover:bg-rose-50 rounded-lg cursor-pointer"
                  title="Keluar"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <Link
                href="/login"
                onClick={() => setMobileMenuOpen(false)}
                className="w-full flex items-center justify-center gap-2 bg-emerald-700 hover:bg-emerald-800 text-white py-2.5 px-3 rounded-xl text-xs font-bold shadow-sm cursor-pointer"
              >
                <User className="w-4 h-4" />
                <span>Masuk / Bikin Akun</span>
              </Link>
            )}
          </div>

          {navLinks.map((link) => {
            const isActive = pathname === link.href || (link.href !== '/' && pathname.startsWith(link.href));
            return (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setMobileMenuOpen(false)}
                className={`block px-4 py-3 rounded-xl text-base font-semibold transition-colors ${
                  isActive
                    ? 'bg-emerald-50 text-emerald-700'
                    : 'text-slate-700 hover:bg-slate-50'
                }`}
              >
                {link.name}
              </Link>
            );
          })}
          <div className="pt-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500 font-medium px-4">
            <div className="flex items-center gap-2">
              <PhoneCall className="w-4 h-4 text-emerald-700" />
              <span>WhatsApp CS: 0813-2999-0699</span>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
