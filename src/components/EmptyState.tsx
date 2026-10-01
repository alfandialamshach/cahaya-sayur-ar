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
}

export default function EmptyState({
  title,
  description,
  actionLabel,
  actionHref,
  onActionClick,
  icon,
}: EmptyStateProps) {
  return (
    <div className="py-16 px-4 text-center flex flex-col items-center justify-center bg-slate-50/70 border border-dashed border-slate-200 rounded-3xl my-6">
      <div className="w-20 h-20 bg-emerald-100/70 rounded-full flex items-center justify-center text-emerald-600 mb-4 shadow-sm">
        {icon || <ShoppingBag className="w-10 h-10" />}
      </div>
      <h3 className="text-xl font-bold text-slate-900 mb-2">{title}</h3>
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
