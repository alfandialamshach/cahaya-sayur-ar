import Link from 'next/link';
import { CategoryInfo } from '@/src/types/product';
import { ChevronRight } from 'lucide-react';
import DynamicIcon from '@/src/components/DynamicIcon';

interface CategoryCardProps {
  category: CategoryInfo;
}

export default function CategoryCard({ category }: CategoryCardProps) {
  return (
    <Link
      href={`/kategori/${category.slug}`}
      className="group relative bg-white rounded-2xl border border-slate-100 p-5 shadow-sm hover:shadow-lg hover:border-emerald-200 transition-all duration-300 flex flex-col justify-between overflow-hidden cursor-pointer"
    >
      <div className={`w-14 h-14 rounded-2xl bg-gradient-to-br ${category.gradient} flex items-center justify-center text-white shadow-md mb-4 group-hover:scale-110 transition-transform duration-300`}>
        <DynamicIcon name={category.iconName} className="w-7 h-7" />
      </div>

      <div>
        <div className="flex items-center justify-between">
          <h3 className="font-extrabold text-slate-900 text-lg group-hover:text-emerald-700 transition-colors">
            {category.name}
          </h3>
          <ChevronRight className="w-5 h-5 text-slate-500 group-hover:text-emerald-700 group-hover:translate-x-1 transition-all" />
        </div>
        <p className="text-xs text-slate-500 mt-1 line-clamp-2 leading-snug">
          {category.description}
        </p>
      </div>

      <div className="mt-4 pt-3 border-t border-slate-50 flex items-center justify-between text-xs text-slate-500">
        <span>Koleksi Segar</span>
        <span className="bg-emerald-50 text-emerald-700 font-bold px-2 py-0.5 rounded-md">
          {category.itemCount}+ Produk
        </span>
      </div>
    </Link>
  );
}
