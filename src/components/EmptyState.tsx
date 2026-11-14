import Link from 'next/link';
import { ShoppingBag, ArrowRight } from 'lucide-react';
import Button from './Button';

interface EmptyStateProps {
  title: string;
  description: string;
  actionLabel?: string;
  actionHref?: string;
  onActionClick?: () => void;
  icon?: React.ReactNode;
  /** Tingkat heading judul; pakai 1 bila halaman tidak punya h1 lain. */
  headingLevel?: 1 | 2 | 3;
}

export default function EmptyState({
  title,
  description,
  actionLabel,
  actionHref,
  onActionClick,
  icon,
  headingLevel = 3,
}: EmptyStateProps) {
  const Heading = `h${headingLevel}` as const;
  return (
    <div className="py-16 px-4 text-center flex flex-col items-center justify-center bg-slate-50/70 border border-dashed border-slate-200 rounded-3xl my-6">
      <div className="w-20 h-20 bg-emerald-100/70 rounded-full flex items-center justify-center text-emerald-700 mb-4 shadow-sm">
        {icon || <ShoppingBag className="w-10 h-10" />}
      </div>
      <Heading className="text-xl font-bold text-slate-900 mb-2">{title}</Heading>
      <p className="text-slate-500 text-sm max-w-md mb-6 leading-relaxed">
        {description}
      </p>

      {actionHref && (
        <Link href={actionHref}>
          <Button variant="primary" size="md">
            <span>{actionLabel || 'Kembali Ke Produk'}</span>
            <ArrowRight className="w-4 h-4" />
          </Button>
        </Link>
      )}

      {onActionClick && !actionHref && (
        <Button variant="primary" size="md" onClick={onActionClick}>
          <span>{actionLabel || 'Action'}</span>
          <ArrowRight className="w-4 h-4" />
        </Button>
      )}
    </div>
  );
}
