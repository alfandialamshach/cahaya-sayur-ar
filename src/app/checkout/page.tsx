'use client';

import { useState, useEffect, useRef, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { ArrowLeft, AlertTriangle } from 'lucide-react';
import { useCartStore } from '@/src/store/cartStore';
import { useToastStore } from '@/src/store/toastStore';
import { useHydrated } from '@/src/hooks/useHydrated';
import Button from '@/src/components/Button';
import InvoiceModal from '@/src/components/InvoiceModal';
import { useCustomerAuthStore } from '@/src/store/customerAuthStore';
import { useStoreSettings } from '@/src/store/settingsStore';
import { useUserProfileStore } from '@/src/store/userProfileStore';
import { calculateShipping, SHIPPING_ZONES } from '@/src/utils/shipping';
import {
  fetchProductsFromBackend,
  submitCheckoutOrderToBackend,
  validatePromoCodeWithBackend,
  fetchDokuEnabled,
  fetchMyOrders,
  startDokuPayment,
} from '@/src/services/api';
import type { InvoiceData } from '@/src/types/invoice';
import { formatRupiah } from '@/src/utils/format';
import AccountBanner from './_components/AccountBanner';
import RecipientFormCard from './_components/RecipientFormCard';
import DeliverySlotPicker from './_components/DeliverySlotPicker';
import PaymentMethodPicker from './_components/PaymentMethodPicker';
import OrderSummary from './_components/OrderSummary';
import OrderSuccessModal from './_components/OrderSuccessModal';
import {
  DELIVERY_LABELS,
  validateRecipient,
  type DeliverySlot,
  type PaymentMethod,
  type RecipientErrors,
  type RecipientForm,
} from './_components/options';

function CheckoutContent() {
  const searchParams = useSearchParams();
  const promoCode = searchParams.get('promo') || '';

  const isHydrated = useHydrated();
  const [loading, setLoading] = useState(false);
  const [hasAutoFilled, setHasAutoFilled] = useState(false);

  const { profile, saveProfile } = useUserProfileStore();
  const { customer } = useCustomerAuthStore();

  // Nota hanya terisi setelah server mengonfirmasi pesanan; ini juga penanda "pesanan berhasil".
  const [isInvoiceOpen, setIsInvoiceOpen] = useState(false);
  const [currentInvoice, setCurrentInvoice] = useState<InvoiceData | null>(null);

  const [form, setForm] = useState<RecipientForm>({
    fullName: '',
    whatsapp: '',
    address: '',
    subDistrict: '',
    city: 'Kabupaten Banyumas',
    notes: '',
    zoneId: searchParams.get('zone') || 'wangon-kota',
  });
  const [errors, setErrors] = useState<RecipientErrors>({});
  const setField = <K extends keyof RecipientForm>(field: K, value: RecipientForm[K]) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => (prev[field] ? { ...prev, [field]: undefined } : prev)); // galat hilang begitu bidangnya diperbaiki
  };
  const [deliveryTime, setDeliveryTime] = useState<DeliverySlot>('subuh');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('qris');
  const [dokuEnabled, setDokuEnabled] = useState(false);
  useEffect(() => {
    void fetchDokuEnabled().then(setDokuEnabled);
  }, []);

  const { items, clearCart, getTotal, getItemCount, refreshFromServer } = useCartStore();

  // Samakan harga & ketersediaan keranjang dengan server (abaikan bila daftar kosong/gagal).
  useEffect(() => {
    if (!isHydrated) return;
    fetchProductsFromBackend()
      .then((products) => products.length > 0 && refreshFromServer(products))
      .catch(() => {});
  }, [isHydrated, refreshFromServer]);
  const showToast = useToastStore((state) => state.showToast);
  const { isClosed, closedNotice, nextDeliveryDates, load: loadStoreSettings } = useStoreSettings();
  // Muat ulang saat checkout dibuka: tanggal antar bergantung pada jam sekarang.
  useEffect(() => {
    loadStoreSettings();
  }, [loadStoreSettings]);

  // Pratinjau diskon voucher dari keranjang; angka final tetap dihitung server saat pesanan dibuat.
  const [discountAmount, setDiscountAmount] = useState(0);
  useEffect(() => {
    if (!promoCode || items.length === 0) return;
    const subtotalNow = items.reduce(
      (t, i) => t + (i.selectedVariant ? i.selectedVariant.price : i.product.price) * i.quantity,
      0,
    );
    validatePromoCodeWithBackend(
      promoCode,
      subtotalNow,
      items.map((i) => ({
        productId: i.product.id,
        category: i.product.category,
        price: i.selectedVariant ? i.selectedVariant.price : i.product.price,
        quantity: i.quantity,
      })),
    )
      .then((r) => setDiscountAmount(r.isValid ? r.discountAmount : 0))
      .catch(() => setDiscountAmount(0));
  }, [promoCode, items]);

  // Isi otomatis dari akun atau profil tersimpan (akun menang untuk nama & WA; tidak menimpa ketikan).
  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect */
    if (isHydrated && !hasAutoFilled) {
      setForm((prev) => ({
        ...prev,
        fullName: prev.fullName || customer?.fullName || profile?.fullName || '',
        whatsapp: prev.whatsapp || customer?.phone || profile?.whatsapp || '',
        address: prev.address || profile?.address || '',
        subDistrict: prev.subDistrict || profile?.subDistrict || '',
        city: profile?.city || prev.city,
      }));
      setHasAutoFilled(true);
    }
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [isHydrated, profile, customer, hasAutoFilled]);

  // Pembeli login yang belum punya alamat di sesi ini: isi dari pesanan checkout terakhirnya (hanya bila belum diketik).
  const zoneParam = searchParams.get('zone');
  const addressRef = useRef(form.address);
  useEffect(() => {
    addressRef.current = form.address;
  }, [form.address]);
  useEffect(() => {
    if (!isHydrated || !customer || profile?.address) return;
    let cancelled = false;
    fetchMyOrders()
      .then((orders) => {
        const last = orders
          .filter((o) => o.type === 'checkout' && o.checkoutData?.address)
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0]?.checkoutData;
        if (cancelled || !last || addressRef.current) return;
        const zone = SHIPPING_ZONES.find((z) => z.name === last.shippingZoneName);
        setForm((prev) =>
          prev.address
            ? prev
            : {
                ...prev,
                address: last.address,
                subDistrict: prev.subDistrict || last.subDistrict,
                city: last.city || prev.city,
                zoneId: !zoneParam && zone ? zone.id : prev.zoneId,
              },
        );
        showToast('Alamat diisi dari pesanan terakhir Anda. Periksa sebelum memesan.', 'info');
      })
      .catch(() => {}); // gagal memuat riwayat: formulir tetap bisa diisi manual
    return () => {
      cancelled = true;
    };
  }, [isHydrated, customer, profile?.address, zoneParam, showToast]);

  if (!isHydrated) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-20 text-center text-slate-500 font-semibold">
        Memuat Halaman Checkout...
      </div>
    );
  }

  const subtotal = getTotal();
  const shippingCalc = calculateShipping(subtotal, form.zoneId);
  const grandTotal = Math.max(0, subtotal + shippingCalc.netShippingFee - discountAmount);

  const handleOrderSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const found = validateRecipient(form);
    const firstInvalid = Object.keys(found)[0];
    if (firstInvalid) {
      setErrors(found);
      showToast('Periksa kembali data penerima.', 'warning');
      document.getElementById(`field-${firstInvalid}`)?.focus();
      return;
    }
    const { fullName, whatsapp, address, subDistrict, city } = form;

    setLoading(true);

    let invoiceData: InvoiceData;
    try {
      // Server menghitung harga, ongkir, voucher, total, stok, dan nomor pesanan.
      invoiceData = await submitCheckoutOrderToBackend({
        fullName,
        whatsapp,
        address,
        subDistrict,
        city,
        deliveryTime: DELIVERY_LABELS[deliveryTime],
        deliverySlot: deliveryTime,
        paymentMethod: paymentMethod.toUpperCase(),
        shippingZoneId: form.zoneId,
        promoCode: promoCode || undefined,
        notes: form.notes,
        items: items.map((item) => ({
          productId: item.product.id,
          variantId: item.selectedVariant?.id,
          quantity: item.quantity,
          note: item.note,
        })),
      });
    } catch (err) {
      setLoading(false);
      showToast(err instanceof Error ? err.message : 'Pesanan gagal dikirim. Silakan coba lagi.', 'error');
      return;
    }

    saveProfile({ fullName, whatsapp, address, subDistrict, city });

    setCurrentInvoice(invoiceData);
    clearCart();

    if (paymentMethod === 'doku') {
      // Pesanan sudah tersimpan; bila halaman bayar gagal dibuka, pembeli bisa membayar dari Pesanan Saya / Lacak.
      try {
        window.location.assign(await startDokuPayment(invoiceData.orderId, whatsapp));
        return; // loading dibiarkan aktif sampai halaman berpindah
      } catch {
        showToast(
          'Pesanan tersimpan, tetapi halaman pembayaran belum bisa dibuka. Bayar lewat menu Pesanan Saya atau Lacak.',
          'warning',
        );
      }
    }
    setLoading(false);
  };

  if (items.length === 0 && !currentInvoice) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-20 text-center space-y-4">
        <h1 className="text-2xl font-bold text-slate-900">Keranjang Belanja Anda Kosong</h1>
        <p className="text-slate-500 text-sm">Tambahkan beberapa produk terlebih dahulu sebelum melakukan checkout.</p>
        <Link href="/produk">
          <Button variant="primary" size="md">
            Lihat Produk
          </Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-28 lg:pb-10 space-y-8">
      {isClosed && (
        <div className="bg-amber-500/10 border-2 border-amber-500/40 rounded-2xl p-6 text-amber-900 flex items-start gap-4 shadow-sm">
          <div className="w-10 h-10 rounded-2xl bg-amber-500 text-slate-950 flex items-center justify-center shrink-0 shadow-sm mt-0.5">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <div>
            <h2 className="font-bold text-base text-amber-950">Toko sedang libur</h2>
            <p className="text-xs text-amber-900 mt-1 leading-relaxed">
              {closedNotice ||
                'Toko sedang libur sementara. Pesanan yang dibuat akan dicatat dan diproses ketika toko kembali buka.'}
            </p>
          </div>
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-6">
        <div>
          <Link
            href="/keranjang"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-emerald-700 mb-2"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Kembali ke Keranjang</span>
          </Link>
          <h1 className="text-3xl font-bold text-slate-900 tracking-tight">Checkout Pesanan</h1>
          <p className="text-slate-500 text-sm mt-1">
            Lengkapi data pengiriman dan pilih metode pembayaran untuk menyelesaikan pesanan.
          </p>
        </div>
      </div>

      <form
        id="checkout-form"
        noValidate
        onSubmit={handleOrderSubmit}
        className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8"
      >
        <div className="lg:col-span-7 space-y-6">
          <AccountBanner customer={customer} />
          <RecipientFormCard form={form} errors={errors} onChange={setField} zone={shippingCalc.zone} />
          <DeliverySlotPicker value={deliveryTime} onChange={setDeliveryTime} dates={nextDeliveryDates} />
          <PaymentMethodPicker value={paymentMethod} onChange={setPaymentMethod} dokuEnabled={dokuEnabled} />
        </div>

        <div className="lg:col-span-5">
          <OrderSummary
            items={items}
            itemCount={getItemCount()}
            subtotal={subtotal}
            shipping={shippingCalc}
            grandTotal={grandTotal}
            loading={loading}
          />
        </div>
      </form>

      {/* Bilah total + tombol pesan di mobile: total dan aksi utama selalu terlihat saat mengisi formulir panjang */}
      {!currentInvoice && (
        <div className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur border-t border-slate-200 px-4 py-3 flex items-center justify-between gap-3 shadow-[0_-4px_16px_rgba(0,0,0,0.08)]">
          <div>
            <div className="text-xs font-semibold text-slate-500">Total Bayar</div>
            <div className="text-lg font-bold text-emerald-700 leading-tight">{formatRupiah(grandTotal)}</div>
          </div>
          <Button
            type="submit"
            form="checkout-form"
            variant="primary"
            size="md"
            disabled={loading}
            className="font-bold"
          >
            {loading ? 'Memproses...' : 'Buat Pesanan'}
          </Button>
        </div>
      )}

      {currentInvoice && <OrderSuccessModal invoice={currentInvoice} onPrint={() => setIsInvoiceOpen(true)} />}

      <InvoiceModal isOpen={isInvoiceOpen} onClose={() => setIsInvoiceOpen(false)} invoice={currentInvoice} />
    </div>
  );
}

export default function CheckoutPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-7xl mx-auto px-4 py-20 text-center text-slate-500 font-semibold">
          Memuat Halaman Checkout...
        </div>
      }
    >
      <CheckoutContent />
    </Suspense>
  );
}
