'use client';

import { Minus, Plus } from 'lucide-react';

interface QuantitySelectorProps {
  quantity: number;
  onIncrease: () => void;
  onDecrease: () => void;
  min?: number;
  max?: number;
  size?: 'sm' | 'md' | 'lg';
}

export default function QuantitySelector({
  quantity,
  onIncrease,
  onDecrease,
  min = 1,
  max = 99,
  size = 'md',
}: QuantitySelectorProps) {
  const sizeClasses = {
    sm: 'h-11 sm:h-8 text-xs',
    md: 'h-11 sm:h-10 text-sm',
    lg: 'h-12 text-base',
  };

  const btnWidthClass = {
    sm: 'w-11 sm:w-8',
    md: 'w-11 sm:w-10',
    lg: 'w-12',
  };

  return (
    <div className={`inline-flex items-center rounded-xl border border-slate-200 bg-slate-50 overflow-hidden ${sizeClasses[size]}`}>
      <button
        type="button"
        onClick={onDecrease}
        disabled={quantity <= min}
        className={`${btnWidthClass[size]} h-full flex items-center justify-center text-slate-600 hover:text-emerald-700 hover:bg-slate-100 disabled:opacity-30 disabled:cursor-not-allowed transition-colors focus:outline-none`}
        aria-label="Kurangi jumlah"
      >
        <Minus className="w-4 h-4" />
      </button>

      <span className="px-3 font-bold text-slate-900 min-w-[2.5rem] text-center select-none">
        {quantity}
      </span>

      <button
        type="button"
        onClick={onIncrease}
        disabled={quantity >= max}
        className={`${btnWidthClass[size]} h-full flex items-center justify-center text-slate-600 hover:text-emerald-700 hover:bg-slate-100 disabled:opacity-30 disabled:cursor-not-allowed transition-colors focus:outline-none`}
        aria-label="Tambah jumlah"
      >
        <Plus className="w-4 h-4" />
      </button>
    </div>
  );
}
