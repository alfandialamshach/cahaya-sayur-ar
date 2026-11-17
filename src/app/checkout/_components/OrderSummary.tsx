import Button from '@/src/components/Button';
import { formatRupiah } from '@/src/utils/format';
import { calculateShipping } from '@/src/utils/shipping';
import type { CartItem } from '@/src/types/product';

export default function OrderSummary({
  items,
  itemCount,
  subtotal,
  shipping,
  grandTotal,
  loading,
}: {
  items: CartItem[];
  itemCount: number;
  subtotal: number;
  shipping: ReturnType<typeof calculateShipping>;
  grandTotal: number;
  loading: boolean;
}) {
  return (
    <div className="bg-white rounded-3xl p-4 sm:p-8 border border-slate-200 shadow-sm space-y-6 lg:sticky lg:top-24">
      <h2 className="font-extrabold text-slate-900 text-lg border-b border-slate-100 pb-3">
        Ringkasan Pesanan ({itemCount} Item)
      </h2>

      <div className="space-y-3 max-h-60 overflow-y-auto pr-1">
        {items.map((item) => {
          const price = item.selectedVariant ? item.selectedVariant.price : item.product.price;
          const itemKey = `${item.product.id}-${item.selectedVariant?.id || 'default'}`;
          return (
            <div key={itemKey} className="flex items-center justify-between text-xs py-1.5 border-b border-slate-50">
              <div className="flex items-center gap-2">
                <span className="font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded">{item.quantity}x</span>
                <span className="font-bold text-slate-800 line-clamp-1">
                  {item.product.name}
                  {item.selectedVariant && (
                    <span className="text-amber-800 font-normal ml-1">({item.selectedVariant.name})</span>
                  )}
                </span>
              </div>
              <span className="font-extrabold text-slate-900 shrink-0 ml-2">{formatRupiah(price * item.quantity)}</span>
            </div>
          );
        })}
      </div>

      <div className="space-y-2.5 text-sm text-slate-600 border-t border-slate-100 pt-4">
        <div className="flex justify-between">
          <span>Subtotal Produk</span>
          <span className="font-bold text-slate-900">{formatRupiah(subtotal)}</span>
        </div>

        <div className="flex justify-between items-center text-xs">
          <span>Tarif Ongkir Wilayah</span>
          <span className="font-semibold text-slate-700">{formatRupiah(shipping.baseFee)}</span>
        </div>

        {shipping.isEligibleForFreeShipping && (
          <div className="flex justify-between items-center text-xs text-emerald-700 font-bold">
            <span>Subsidi Gratis Ongkir (Maks Rp 10.000)</span>
            <span>-{formatRupiah(shipping.freeShippingSubsidy)}</span>
          </div>
        )}

        <div className="flex justify-between items-center pt-1 border-t border-dashed border-slate-200">
          <span className="font-semibold text-slate-800">Ongkos Kirim Final</span>
          {shipping.netShippingFee === 0 ? (
            <span className="text-xs font-extrabold text-emerald-700 bg-emerald-100 px-2.5 py-1 rounded">
              GRATIS ONGKIR
            </span>
          ) : (
            <div className="text-right">
              <span className="font-bold text-slate-900">{formatRupiah(shipping.netShippingFee)}</span>
              {shipping.excessShippingFee > 0 && (
                <div className="text-[10px] font-bold text-amber-700">(sisa ongkir setelah subsidi)</div>
              )}
            </div>
          )}
        </div>

        {shipping.excessShippingFee > 0 && (
          <div className="text-[11px] text-blue-900 bg-blue-50 p-2.5 rounded-xl border border-blue-200">
            Subsidi Rp 10.000 dipasang. Sisa kelebihan ongkir area <strong>{shipping.zone.name}</strong>:{' '}
            <strong>{formatRupiah(shipping.excessShippingFee)}</strong>.
          </div>
        )}

        <div className="border-t border-slate-200 pt-3 flex justify-between items-baseline">
          <span className="font-bold text-slate-900 text-base">Total Bayar</span>
          <span className="font-black text-emerald-700 text-2xl">{formatRupiah(grandTotal)}</span>
        </div>
      </div>

      <Button
        type="submit"
        variant="primary"
        size="lg"
        fullWidth
        disabled={loading}
        className="font-extrabold bg-emerald-700 hover:bg-emerald-800 shadow-lg shadow-emerald-600/30 text-base"
      >
        {loading ? 'Memproses Pesanan...' : 'Buat Pesanan Sekarang'}
      </Button>

      <p className="text-[11px] text-center text-slate-500">
        Dengan mengklik tombol di atas, Anda menyetujui syarat &amp; ketentuan transaksi Cahaya Sayur AR.
      </p>
    </div>
  );
}
