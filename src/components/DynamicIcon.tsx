import {
  Apple,
  Headphones,
  Leaf,
  PackageCheck,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Tag,
  Truck,
  type LucideIcon,
} from 'lucide-react';

// Nama ikon dari backend/data -> komponen lucide. Nama tak dikenal memakai Leaf.
const ICONS: Record<string, LucideIcon> = {
  Leaf,
  Carrot: Leaf,
  Apple,
  Sparkles,
  ShoppingBag,
  Package: PackageCheck,
  PackageCheck,
  ShieldCheck,
  Truck,
  Tag,
  Headphones,
};

export default function DynamicIcon({ name, className }: { name: string; className?: string }) {
  const Icon = ICONS[name] ?? Leaf;
  return <Icon className={className} />;
}
