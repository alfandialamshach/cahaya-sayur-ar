'use client';

import { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname, useRouter } from 'next/navigation';
import { useCartStore } from '@/src/store/cart';
import { useFavoriteStore } from '@/src/store/favorites';
import { useHydrated } from '@/src/hooks/useHydrated';
import { useStoreSettings } from '@/src/store/storeSettings';
import { 
  ShoppingBag, 
  Heart, 
  Search, 
  Menu, 
  X, 
  PhoneCall, 
  Sparkles,
  ShieldCheck,
  AlertTriangle
} from 'lucide-react';



export default function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const isHydrated = useHydrated();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const getItemCount = useCartStore((state) => state.getItemCount);
  const favorites = useFavoriteStore((state) => state.favorites);

  const itemCount = isHydrated ? getItemCount() : 0;
  const favoriteCount = isHydrated ? favorites.length : 0;

  const navLinks = [
    { name: 'Beranda', href: '/' },
    { name: 'Produk', href: '/produk' },
    { name: 'Kategori', href: '/kategori/sayuran' },
    { name: 'Pesanan Hajatan', href: '/pesanan-hajatan' },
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
      
      {/* Store Closed Banner */}
      {storeIsClosed && (
        <div className="bg-amber-500 text-slate-950 text-xs py-2 px-4 text-center font-bold flex items-center justify-center gap-2 border-b border-amber-600 shadow-inner">
          <AlertTriangle className="w-4 h-4 shrink-0 animate-bounce" />
          <span><strong>PENGUMUMAN TOKO LIBUR:</strong> {closedNotice || 'Toko sedang libur sementara.'}</span>
        </div>
      )}

      {/* Top Banner */}
      <div className="bg-emerald-800 text-emerald-50 text-xs py-1.5 px-4 text-center font-medium flex items-center justify-center gap-2">
        <Sparkles className="w-3.5 h-3.5 text-amber-300 animate-pulse" />
        <span>Gratis Ongkir (Subsidi s/d Rp 10.000) Pembelian di Atas Rp 50.000! | Pesanan Borongan Hajatan Siap Antar!</span>

        <Link href="/pesanan-hajatan" className="underline hover:text-amber-200 font-semibold ml-1 hidden sm:inline">
          Request Hajatan &rarr;
        </Link>
      </div>


      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-20">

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
              className="h-12 sm:h-14 w-auto object-contain group-hover:scale-105 transition-transform duration-200"
              priority
            />
          </Link>

          {/* Desktop Nav Links */}
          <nav className="hidden md:flex items-center gap-1 lg:gap-2">
            {navLinks.map((link) => {
              const isActive = pathname === link.href || (link.href !== '/' && pathname.startsWith(link.href));
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`px-3 py-2 rounded-xl text-sm font-semibold transition-colors duration-150 ${isActive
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
          <div className="flex items-center gap-2 sm:gap-3">
            {/* Quick Search Button */}
            <button
              onClick={() => setSearchOpen(!searchOpen)}
              className="p-2.5 rounded-xl text-slate-700 hover:text-emerald-700 hover:bg-emerald-50 transition-colors focus:outline-none focus:ring-2 focus:ring-emerald-500"
              aria-label="Cari produk"
            >
              <Search className="w-5 h-5" />
            </button>

            {/* Favorite Counter */}
            <Link
              href="/produk?favorite=true"
              className="relative p-2.5 rounded-xl text-slate-700 hover:text-rose-600 hover:bg-rose-50 transition-colors focus:outline-none focus:ring-2 focus:ring-emerald-500"
              aria-label="Favorit"
            >
              <Heart className="w-5 h-5" />
              {favoriteCount > 0 && (
                <span className="absolute top-1.5 right-1.5 w-4 h-4 bg-rose-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center animate-pulse">
                  {favoriteCount}
                </span>
              )}
            </Link>

            {/* Admin Panel Link */}
            <Link
              href="/admin"
              className="p-2.5 rounded-xl text-slate-700 hover:text-emerald-700 hover:bg-emerald-50 transition-colors focus:outline-none focus:ring-2 focus:ring-emerald-500"
              aria-label="Admin Panel"
              title="Admin Panel"
            >
              <ShieldCheck className="w-5 h-5 text-emerald-600" />
            </Link>

            {/* Cart Counter Button */}
            <Link
              href="/keranjang"
              className="relative flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white px-3.5 py-2.5 rounded-xl shadow-md shadow-emerald-600/20 transition-all duration-200 active:scale-95 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              aria-label="Keranjang Belanja"
            >

              <ShoppingBag className="w-5 h-5" />
              <span className="font-bold text-sm hidden sm:inline">Keranjang</span>
              <span className="w-5 h-5 bg-white text-emerald-800 text-xs font-extrabold rounded-full flex items-center justify-center shadow-inner">
                {itemCount}
              </span>
            </Link>

            {/* Mobile Menu Button */}
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2.5 rounded-xl md:hidden text-slate-700 hover:bg-slate-100 transition-colors focus:outline-none focus:ring-2 focus:ring-emerald-500"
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
              <Search className="w-5 h-5 text-emerald-600 absolute left-3.5 pointer-events-none" />
              <input
                type="text"
                placeholder="Cari sayuran segar atau bumbu dapur..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                autoFocus
                className="w-full pl-11 pr-24 py-3 bg-white rounded-xl border border-emerald-200 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 text-slate-900 shadow-sm"
              />
              <button
                type="submit"
                className="absolute right-2 px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-medium text-xs rounded-lg transition-colors cursor-pointer"
              >
                Cari
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Mobile Drawer Menu */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-slate-100 bg-white px-4 pt-3 pb-6 space-y-2 shadow-lg">
          {navLinks.map((link) => {
            const isActive = pathname === link.href || (link.href !== '/' && pathname.startsWith(link.href));
            return (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setMobileMenuOpen(false)}
                className={`block px-4 py-3 rounded-xl text-base font-semibold transition-colors ${isActive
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
              <PhoneCall className="w-4 h-4 text-emerald-600" />
              <span>WhatsApp CS: 0813-2999-0699</span>
            </div>

          </div>
        </div>
      )}
    </header>
  );
}
