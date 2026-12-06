import type { Metadata } from 'next';
import { Geist, Geist_Mono } from 'next/font/google';
import './globals.css';
import Navbar from '@/src/components/Navbar';
import Footer from '@/src/components/Footer';
import HideOnAdmin from '@/src/components/HideOnAdmin';
import Toast from '@/src/components/Toast';
import ConfirmHost from '@/src/components/ConfirmHost';
import DataBootstrap from '@/src/components/DataBootstrap';

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
});

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
});

export const metadata: Metadata = {
  title: 'Cahaya Sayur AR — Sayuran Segar Wangon & Sekitarnya',
  description:
    'Belanja sayuran segar, bumbu dapur, dan kebutuhan harian keluarga di area Wangon dan sekitarnya (Banyumas) bersama Cahaya Sayur AR. 100% segar & alami.',
  keywords: [
    'sayuran segar Wangon',
    'toko sayur Wangon',
    'bumbu dapur Wangon',
    'Cahaya Sayur AR',
    'sayur Banyumas',
    'belanja pangan Wangon',
  ],
  openGraph: {
    title: 'Cahaya Sayur AR — Sayuran Segar Wangon & Sekitarnya',
    description: 'Belanja sayuran segar dan kebutuhan harian berkualitas area Wangon & sekitarnya.',
    siteName: 'Cahaya Sayur AR',
    locale: 'id_ID',
    type: 'website',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="id" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col bg-slate-50 text-slate-900 font-sans">
        <DataBootstrap />
        <HideOnAdmin>
          <Navbar />
        </HideOnAdmin>
        <main className="flex-1">{children}</main>
        <HideOnAdmin>
          <Footer />
        </HideOnAdmin>
        <Toast />
        <ConfirmHost />
      </body>
    </html>
  );
}
