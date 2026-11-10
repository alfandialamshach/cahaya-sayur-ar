import { CategoryInfo } from '@/src/types/product';

export const CATEGORIES: CategoryInfo[] = [
  {
    id: 'sayuran',
    name: 'Sayuran Segar',
    slug: 'sayuran',
    description: 'Pilihan sayuran segar dan berkualitas untuk masakan harian keluarga.',
    iconName: 'Leaf',
    itemCount: 6,
    gradient: 'from-emerald-500 to-green-600',
  },
  {
    id: 'bumbu-dapur',
    name: 'Bumbu Dapur',
    slug: 'bumbu-dapur',
    description: 'Rempah-rempah alami asli Indonesia untuk masakan lezat keluarga.',
    iconName: 'Sparkles',
    itemCount: 4,
    gradient: 'from-rose-500 to-red-600',
  },
  {
    id: 'kebutuhan-pokok',
    name: 'Kebutuhan Pokok',
    slug: 'kebutuhan-pokok',
    description: 'Beras, minyak, dan bahan pangan dasar berkualitas terjamin.',
    iconName: 'ShoppingBag',
    itemCount: 1,
    gradient: 'from-blue-500 to-indigo-600',
  },
  {
    id: 'paket-hemat',
    name: 'Paket Hemat',
    slug: 'paket-hemat',
    description: 'Solusi masak praktis dan hemat untuk menu harian keluarga.',
    iconName: 'PackageCheck',
    itemCount: 2,
    gradient: 'from-teal-500 to-emerald-700',
  },
];

export const HERO_SLIDES = [
  {
    title: "Sayuran Segar & Pangan Harian",
    subtitle: "Belanja kebutuhan dapur dan sayur harian segar area Wangon & sekitarnya dengan mudah dan praktis.",
    badge: "Segar & Dipilah Harian",
    ctaPrimary: "Belanja Sekarang",
    ctaSecondary: "Lihat Produk",
  }
];

export const ADVANTAGES = [
  {
    icon: 'ShieldCheck',
    title: 'Sayur Dipilah Bersih',
    description: 'Diperiksa dan dipilah manual saban pagi sebelum dikemas untuk menjaga kualitas barang.',
  },
  {
    icon: 'Truck',
    title: 'Pengantaran Kurir Lokal',
    description: 'Diantar langsung oleh tim kurir kami khusus untuk wilayah Wangon & sekitarnya.',
  },
  {
    icon: 'Tag',
    title: 'Harga Wajar & Timbangan Pas',
    description: 'Timbangan jujur dan transparan sesuai pesanan tanpa biaya tersembunyi.',
  },
  {
    icon: 'Headphones',
    title: 'Layanan CS WhatsApp',
    description: 'Siap membantu pertanyaan pesanan, stok harian, dan rekomendasi bahan masak Anda.',
  },
];
