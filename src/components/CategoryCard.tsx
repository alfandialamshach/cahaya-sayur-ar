import Link from 'next/link';
import { CategoryInfo } from '@/src/types/product';
import { Leaf, Apple, Sparkles, ShoppingBag, PackageCheck, ChevronRight } from 'lucide-react';

interface CategoryCardProps {
  category: CategoryInfo;
}

export default function CategoryCard({ category }: CategoryCardProps) {
  const renderIcon = (name: string) => {
    switch (name) {
      case 'Leaf':
        return <Leaf className="w-7 h-7" />;
      case 'Apple':
        return <Apple className="w-7 h-7" />;
      case 'Sparkles':
        return <Sparkles className="w-7 h-7" />;
      case 'ShoppingBag':
        return <ShoppingBag className="w-7 h-7" />;
      case 'PackageCheck':
        return <PackageCheck className="w-7 h-7" />;
      default:
        return <Leaf className="w-7 h-7" />;
    }
  };

  return (
    <Link
      href={`/kategori/${category.slug}`}
      className="group relative bg-white rounded-2xl border border-slate-100 p-5 shadow-sm hover:shadow-lg hover:border-emerald-200 transition-all duration-300 flex flex-col justify-between overflow-hidden cursor-pointer"
    >
      <div className={`w-14 h-14 rounded-2xl bg-gradient-to-br ${category.gradient} flex items-center justify-center text-white shadow-md mb-4 group-hover:scale-110 transition-transform duration-300`}>
        {renderIcon(category.iconName)}
      </div>

      <div>
        <div className="flex items-center justify-between">
          <h3 className="font-extrabold text-slate-900 text-lg group-hover:text-emerald-700 transition-colors">
            {category.name}
          </h3>
          <ChevronRight className="w-5 h-5 text-slate-400 group-hover:text-emerald-600 group-hover:translate-x-1 transition-all" />
        </div>
        <p className="text-xs text-slate-500 mt-1 line-clamp-2 leading-snug">
          {category.description}
        </p>
      </div>

      <div className="mt-4 pt-3 border-t border-slate-50 flex items-center justify-between text-xs text-slate-400">
        <span>Koleksi Segar</span>
        <span className="bg-emerald-50 text-emerald-700 font-bold px-2 py-0.5 rounded-md">
          {category.itemCount}+ Produk
        </span>
      </div>
    </Link>
  );
}
