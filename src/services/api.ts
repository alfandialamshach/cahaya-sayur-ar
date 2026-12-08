import { Product, CategoryInfo } from '@/src/types/product';
import type { Partner } from '@/src/types/partner';
import type { PromoCode, PromoValidationResult } from '@/src/types/promo';
import type { OrderRecord } from '@/src/types/order';
import type { InvoiceData, HajatanInvoiceData } from '@/src/types/invoice';
import { formatOrderDate } from '@/src/utils/format';
import { withDeliveryDate } from '@/src/utils/delivery';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8080/api/v1';

/**
 * fetch ke API dengan cookie sesi (HttpOnly). Request tulis membawa header anti-CSRF yang
 * diwajibkan backend untuk sesi berbasis cookie.
 */
function apiFetch(url: string, init: RequestInit = {}): Promise<Response> {
  const method = (init.method || 'GET').toUpperCase();
  const headers = new Headers(init.headers);
  if (method !== 'GET' && method !== 'HEAD') headers.set('X-Requested-With', 'XMLHttpRequest');
  return fetch(url, { ...init, headers, credentials: 'include' });
}

export interface SessionUser {
  id: number;
  username: string;
  fullName: string;
  email: string;
  avatar?: string;
  phone?: string;
  role: 'customer' | 'admin';
}

/** Akun dari cookie sesi saat ini, atau null bila belum masuk / sesi tidak valid. */
export async function fetchSessionUser(): Promise<SessionUser | null> {
  try {
    const res = await apiFetch(`${API_BASE_URL}/auth/session`, { cache: 'no-store' });
    if (!res.ok) return null;
    return (await res.json()).data ?? null;
  } catch {
    // Backend tidak terjangkau = sesi tidak terverifikasi (tanpa bypass offline).
    return null;
  }
}

/** Sesi admin valid hanya bila cookie sesi milik akun berperan 'admin'. */
export async function verifyAdminSession(): Promise<boolean> {
  return (await fetchSessionUser())?.role === 'admin';
}

/** Hapus cookie sesi di server. */
export async function logoutSession(): Promise<void> {
  try {
    await apiFetch(`${API_BASE_URL}/auth/logout`, { method: 'POST' });
  } catch {
    // Gagal jaringan: cookie tetap kedaluwarsa sendiri sesuai masa berlakunya.
  }
}

// ==========================================
// 1. PRODUK (PUBLIC)
// ==========================================
export async function fetchProductsFromBackend(search = '', category = '', sort = ''): Promise<Product[]> {
  const params = new URLSearchParams();
  if (search) params.set('search', search);
  if (category) params.set('category', category);
  if (sort) params.set('sort', sort);

  const res = await apiFetch(`${API_BASE_URL}/products?${params.toString()}`, {
    cache: 'no-store',
  });
  if (!res.ok) throw new Error('Gagal memuat produk dari server');
  const json = await res.json();
  return json.data || [];
}

// ==========================================
// 2. CHECKOUT & ORDERS (PUBLIC)
// ==========================================
interface CheckoutOrderPayload {
  fullName: string;
  whatsapp: string;
  address: string;
  subDistrict: string;
  city: string;
  deliveryTime: string;
  deliverySlot?: string;
  paymentMethod: string;
  shippingZoneId: string;
  promoCode?: string;
  notes?: string;
  items: Array<{ productId: number; variantId?: string; quantity: number; note?: string }>;
}

/**
 * Kirim pesanan. Server menghitung harga, ongkir, promo, total, dan nomor pesanan;
 * hasilnya dikembalikan sebagai InvoiceData.
 */
export async function submitCheckoutOrderToBackend(payload: CheckoutOrderPayload): Promise<InvoiceData> {
  const res = await apiFetch(`${API_BASE_URL}/orders`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Gagal menyimpan pesanan');
  }

  const { data } = await res.json();
  return {
    orderId: data.id,
    date: formatOrderDate(data.createdAt),
    fullName: data.fullName,
    whatsapp: data.whatsapp,
    address: data.address,
    subDistrict: data.subDistrict,
    city: data.city,
    deliveryTime: withDeliveryDate(data.deliveryTime, data.deliveryDate),
    deliveryDate: data.deliveryDate,
    paymentMethod: data.paymentMethod,
    items: (data.items || []).map((i: { name: string; unit: string; price: number; quantity: number }) => ({
      name: i.name,
      unit: i.unit,
      price: i.price,
      quantity: i.quantity,
    })),
    subtotal: data.subtotal,
    discountAmount: data.promoDiscount || 0,
    shippingZoneName: data.shippingZoneName,
    baseShippingFee: data.baseShippingFee,
    freeShippingSubsidy: data.freeShippingSubsidy,
    netShippingFee: data.netShippingFee,
    grandTotal: data.grandTotal,
    notes: data.notes,
    paymentStatus: data.paymentStatus,
  };
}

/** Apakah pembayaran online (DOKU) aktif di server. */
export async function fetchDokuEnabled(): Promise<boolean> {
  try {
    const res = await apiFetch(`${API_BASE_URL}/payments/methods`, { cache: 'no-store' });
    return res.ok && Boolean((await res.json()).data?.doku);
  } catch {
    return false;
  }
}

/** Fitur "kabari saya saat stok ada" aktif hanya bila backend punya gateway WhatsApp. */
export async function fetchStockAlertsEnabled(): Promise<boolean> {
  try {
    const res = await apiFetch(`${API_BASE_URL}/stock-alerts`, { cache: 'no-store' });
    return res.ok && Boolean((await res.json()).data?.enabled);
  } catch {
    return false;
  }
}

export async function subscribeStockAlert(productId: number, whatsapp: string): Promise<string> {
  const res = await apiFetch(`${API_BASE_URL}/products/${productId}/stock-alert`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ whatsapp }),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error || 'Gagal menyimpan permintaan');
  return body.message || 'Kami akan mengabari Anda.';
}

/** Buat/ambil halaman bayar DOKU untuk pesanan; butuh nomor WA pemesan. */
export async function startDokuPayment(orderId: string, whatsapp: string): Promise<string> {
  const res = await apiFetch(`${API_BASE_URL}/orders/${encodeURIComponent(orderId)}/pay`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ whatsapp }),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || !body.data?.paymentUrl) throw new Error(body.error || 'Gagal membuka halaman pembayaran');
  return body.data.paymentUrl;
}

export async function submitHajatanOrderToBackend(hajatan: HajatanInvoiceData): Promise<HajatanInvoiceData> {
  const res = await apiFetch(`${API_BASE_URL}/orders/hajatan`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fullName: hajatan.fullName,
      whatsapp: hajatan.whatsapp,
      eventType: hajatan.eventType,
      eventDate: hajatan.eventDate,
      eventTime: hajatan.eventTime,
      budget: hajatan.budget,
      address: hajatan.address,
      requestDetails: hajatan.requestDetails,
      notes: hajatan.notes,
    }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Gagal mengirim pesanan hajatan');
  }

  const json = await res.json();
  return { ...hajatan, requestId: json.data.id };
}

// ==========================================
// 3. VOUCHER & PROMO (PUBLIC)
// ==========================================
export async function validatePromoCodeWithBackend(
  code: string,
  subtotal: number,
  items: Array<{ productId: number; category: string; price: number; quantity: number }>,
): Promise<PromoValidationResult> {
  const res = await apiFetch(`${API_BASE_URL}/promos/validate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code, subtotal, items }),
  });

  if (!res.ok) {
    return {
      isValid: false,
      message: 'Gagal memvalidasi promo',
      discountAmount: 0,
    };
  }

  const json = await res.json();
  return json.data;
}

// ==========================================
// 5. AUTH & DASHBOARD (ADMIN & CUSTOMER)
// ==========================================
interface AuthUserResponse {
  user: SessionUser;
  message?: string;
}

interface RegisterPayload {
  fullName: string;
  email: string;
  password: string;
  phone?: string;
}

/**
 * Pendaftaran Akun Pembeli Standar (Register Form)
 */
export async function authRegisterCustomer(payload: RegisterPayload): Promise<AuthUserResponse> {
  const res = await apiFetch(`${API_BASE_URL}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Pendaftaran gagal. Silakan periksa kembali data Anda.');
  }

  const json = await res.json();
  return json.data;
}

/**
 * Login dengan email / username / no. HP & kata sandi. Dipakai pembeli dan admin (peran ada di respons).
 * `code`: kode autentikator 6 digit, hanya untuk admin bila diaktifkan di server.
 */
export async function authLoginCustomer(username: string, password: string, code?: string): Promise<AuthUserResponse> {
  const res = await apiFetch(`${API_BASE_URL}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password, code }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Email atau kata sandi tidak cocok');
  }

  const json = await res.json();
  return json.data;
}

/**
 * Minta tautan reset kata sandi ke email. Server selalu menjawab sukses (email terdaftar atau tidak).
 */
export async function requestPasswordReset(email: string): Promise<string> {
  const res = await apiFetch(`${API_BASE_URL}/auth/forgot-password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email }),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error || 'Gagal meminta tautan reset');
  return json.message as string;
}

/**
 * Pasang kata sandi baru memakai token dari tautan email.
 */
export async function resetPassword(token: string, password: string): Promise<string> {
  const res = await apiFetch(`${API_BASE_URL}/auth/reset-password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token, password }),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(json.error || 'Gagal mengatur ulang kata sandi');
  return json.message as string;
}

// ---- Pemetaan respons pesanan server -> OrderRecord (dipakai admin dan riwayat pembeli) ----
/* eslint-disable @typescript-eslint/no-explicit-any */
function toCheckoutRecord(item: any): OrderRecord {
  return {
    id: item.id,
    type: 'checkout',
    createdAt: item.createdAt,
    status: item.status,
    checkoutData: {
      orderId: item.id,
      date: formatOrderDate(item.createdAt),
      fullName: item.fullName,
      whatsapp: item.whatsapp,
      address: item.address,
      subDistrict: item.subDistrict,
      city: item.city,
      deliveryTime: withDeliveryDate(item.deliveryTime, item.deliveryDate),
      deliveryDate: item.deliveryDate,
      paymentMethod: item.paymentMethod,
      shippingZoneName: item.shippingZoneName,
      baseShippingFee: item.baseShippingFee,
      freeShippingSubsidy: item.freeShippingSubsidy,
      netShippingFee: item.netShippingFee,
      subtotal: item.subtotal,
      discountAmount: item.promoDiscount || 0,
      grandTotal: item.grandTotal,
      notes: item.notes,
      paymentStatus: item.paymentStatus,
      items: item.items || [],
    },
  };
}

function toHajatanRecord(item: any): OrderRecord {
  return {
    id: item.id,
    type: 'hajatan',
    createdAt: item.createdAt,
    status: item.status,
    hajatanData: {
      requestId: item.id,
      date: formatOrderDate(item.createdAt),
      fullName: item.fullName,
      whatsapp: item.whatsapp,
      eventType: item.eventType,
      eventDate: item.eventDate,
      eventTime: item.eventTime,
      budget: item.budget,
      address: item.address,
      requestDetails: item.requestDetails,
      notes: item.notes,
    },
  };
}
/* eslint-enable @typescript-eslint/no-explicit-any */

function sortNewestFirst(orders: OrderRecord[]): OrderRecord[] {
  return orders.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

/**
 * Cap ringkas perubahan pesanan (jumlah + waktu ubah terakhir). Panel admin memeriksa ini tiap 30 detik
 * dan baru mengunduh daftar penuh bila capnya berubah.
 */
export async function adminFetchOrdersStamp(): Promise<string> {
  const res = await apiFetch(`${API_BASE_URL}/admin/orders/stamp`, { cache: 'no-store' });
  if (!res.ok) throw new Error('Gagal memeriksa perubahan pesanan');
  const { data } = await res.json();
  return `${data.count}|${data.latestUpdate}`;
}

export async function adminFetchOrders(status = '', search = ''): Promise<OrderRecord[]> {
  const params = new URLSearchParams();
  if (status && status !== 'ALL') params.set('status', status);
  if (search) params.set('search', search);

  // Ambil kedua jenis order: checkout & hajatan
  const [checkoutRes, hajatanRes] = await Promise.all([
    apiFetch(`${API_BASE_URL}/admin/orders?${params.toString()}`, {
      cache: 'no-store',
    }),
    apiFetch(`${API_BASE_URL}/admin/orders/hajatan?${params.toString()}`, {
      cache: 'no-store',
    }),
  ]);

  const orders: OrderRecord[] = [];
  if (checkoutRes.ok) orders.push(...((await checkoutRes.json()).data || []).map(toCheckoutRecord));
  if (hajatanRes.ok) orders.push(...((await hajatanRes.json()).data || []).map(toHajatanRecord));

  // Sort urut waktu terbaru
  return sortNewestFirst(orders);
}

/** Lacak pesanan publik (checkout atau hajatan menurut prefix ID); wajib nomor WA pemesan. Data mentah server. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function fetchTrackedOrder(id: string, whatsapp: string): Promise<any> {
  const path = id.startsWith('HAJATAN') ? 'orders/hajatan' : 'orders';
  const res = await apiFetch(
    `${API_BASE_URL}/${path}/${encodeURIComponent(id)}?whatsapp=${encodeURIComponent(whatsapp)}`,
    { cache: 'no-store' },
  );
  if (!res.ok) throw new Error('Pesanan tidak ditemukan');
  return (await res.json()).data;
}

/** Riwayat pesanan akun yang sedang masuk (dari server; tidak disimpan di browser). */
export async function fetchMyOrders(): Promise<OrderRecord[]> {
  const res = await apiFetch(`${API_BASE_URL}/account/orders`, { cache: 'no-store' });
  if (!res.ok) throw new Error('Gagal memuat riwayat pesanan');
  const data = (await res.json()).data || {};
  return sortNewestFirst([...(data.orders || []).map(toCheckoutRecord), ...(data.hajatan || []).map(toHajatanRecord)]);
}

export interface Subscription {
  id: number;
  orderId: string;
  /** Hari antar: 0 = Minggu ... 6 = Sabtu. */
  weekday: number;
  active: boolean;
}

/** Langganan mingguan akun ini; enabled=false bila backend tidak bisa mengirim WhatsApp. */
export async function fetchMySubscriptions(): Promise<{ enabled: boolean; items: Subscription[] }> {
  const res = await apiFetch(`${API_BASE_URL}/account/subscriptions`, { cache: 'no-store' });
  if (!res.ok) throw new Error('Gagal memuat langganan');
  const data = (await res.json()).data || {};
  return { enabled: Boolean(data.enabled), items: data.items || [] };
}

export async function createSubscription(orderId: string, weekday: number): Promise<Subscription> {
  const res = await apiFetch(`${API_BASE_URL}/account/subscriptions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ orderId, weekday }),
  });
  await throwIfNotOk(res, 'Gagal membuat langganan');
  return (await res.json()).data;
}

export async function setSubscriptionActive(id: number, active: boolean): Promise<void> {
  const res = await apiFetch(`${API_BASE_URL}/account/subscriptions/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ active }),
  });
  await throwIfNotOk(res, 'Gagal mengubah langganan');
}

export async function deleteSubscription(id: number): Promise<void> {
  const res = await apiFetch(`${API_BASE_URL}/account/subscriptions/${id}`, { method: 'DELETE' });
  await throwIfNotOk(res, 'Gagal menghapus langganan');
}

/** Lempar Error berisi pesan server bila respons gagal (mis. 409 perpindahan status tidak diizinkan). */
async function throwIfNotOk(res: Response, fallback: string): Promise<void> {
  if (res.ok) return;
  const err = await res.json().catch(() => ({}));
  throw new Error(err.error || fallback);
}

export async function adminUpdateOrderStatus(
  id: string,
  type: 'checkout' | 'hajatan',
  status: OrderRecord['status'],
): Promise<void> {
  const url =
    type === 'hajatan'
      ? `${API_BASE_URL}/admin/orders/hajatan/${id}/status`
      : `${API_BASE_URL}/admin/orders/${id}/status`;

  const res = await apiFetch(url, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ status }),
  });

  await throwIfNotOk(res, 'Gagal mengubah status pesanan');
}

export async function adminDeleteOrder(id: string, type: 'checkout' | 'hajatan'): Promise<void> {
  const url = type === 'hajatan' ? `${API_BASE_URL}/admin/orders/hajatan/${id}` : `${API_BASE_URL}/admin/orders/${id}`;

  const res = await apiFetch(url, {
    method: 'DELETE',
  });

  await throwIfNotOk(res, 'Gagal menghapus pesanan');
}

export async function adminCreateProduct(product: Partial<Product>): Promise<Product | null> {
  const res = await apiFetch(`${API_BASE_URL}/admin/products`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(product),
  });
  if (!res.ok) return null;
  const json = await res.json();
  return json.data;
}

export async function adminUpdateProduct(id: number, product: Partial<Product>): Promise<Product | null> {
  const res = await apiFetch(`${API_BASE_URL}/admin/products/${id}`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(product),
  });
  if (!res.ok) return null;
  const json = await res.json();
  return json.data;
}

export async function adminDeleteProduct(id: number): Promise<boolean> {
  const res = await apiFetch(`${API_BASE_URL}/admin/products/${id}`, {
    method: 'DELETE',
  });
  return res.ok;
}

// ==========================================
// 8. LAPORAN TUTUP BUKU & WHATSAPP REKAP
// ==========================================
export interface DailySummaryReport {
  summary: {
    date: string;
    totalOrders: number;
    totalHajatan: number;
    totalRevenue: number;
    cashPayment: number;
    digitalPayment: number;
    pendingCount: number;
    processedCount: number;
    completedCount: number;
    topProducts?: Array<{ name: string; quantity: number; unit: string; total: number }>;
    lowStockProducts?: Array<{ name: string; stock: number; unit: string }>;
    activeOrders?: Array<{
      orderId: string;
      customerName: string;
      address: string;
      slot: string;
      payment: string;
    }>;
    activeOrdersTotal?: number;
    formattedWaMessage: string;
  };
  targetPhone: string;
  whatsAppWebUrl: string;
  messageFormatted: string;
}

export async function adminFetchDailySummary(phone?: string): Promise<DailySummaryReport | null> {
  const query = phone ? `?phone=${encodeURIComponent(phone)}` : '';
  const res = await apiFetch(`${API_BASE_URL}/admin/reports/daily-summary${query}`, {
    cache: 'no-store',
  });
  if (!res.ok) return null;
  const json = await res.json();
  return json.data;
}

export async function adminSendDailySummaryWA(
  targetNumber?: string,
  message?: string,
): Promise<{ success: boolean; message: string; whatsAppWebUrl?: string }> {
  const res = await apiFetch(`${API_BASE_URL}/admin/reports/send-wa`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ targetNumber, message }),
  });
  if (!res.ok) {
    return { success: false, message: 'Gagal mengirim pesan via server' };
  }
  const json = await res.json();
  return {
    success: json.success,
    message: json.message,
    whatsAppWebUrl: json.whatsAppWebUrl,
  };
}

// ==========================================
// 6. DATA MASTER DINAMIS (KATEGORI, PROMO, MITRA, STATUS TOKO)
// ==========================================
async function getList<T>(path: string): Promise<T[]> {
  const res = await apiFetch(`${API_BASE_URL}${path}`, { cache: 'no-store' });
  if (!res.ok) throw new Error(`Gagal memuat ${path}`);
  const json = await res.json();
  return Array.isArray(json.data) ? json.data : [];
}

export const fetchCategories = () => getList<CategoryInfo>('/categories');
export const fetchPromosFromBackend = () => getList<PromoCode>('/promos');
export const fetchPartnersFromBackend = () => getList<Partner>('/partners');

/** Pesanan untuk tanggal D diterima sampai jam `time` (WIB) pada hari D-daysBefore. */
export interface SlotCutoff {
  time: string;
  daysBefore: number;
}

interface StoreSettingsData {
  isClosed: boolean;
  closedNotice: string;
  reopenDate: string;
  deliveryCutoffs: Record<string, SlotCutoff> | null;
  nextDeliveryDates?: Record<string, string>;
}

export async function fetchStoreSettingsFromBackend(): Promise<StoreSettingsData> {
  const res = await apiFetch(`${API_BASE_URL}/settings/store`, { cache: 'no-store' });
  if (!res.ok) throw new Error('Gagal memuat status toko');
  const json = await res.json();
  return json.data;
}

// Request admin generik: melempar Error berisi pesan dari server bila gagal.
async function adminRequest(method: string, path: string, body?: unknown): Promise<void> {
  const res = await apiFetch(`${API_BASE_URL}/admin${path}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Permintaan ke server gagal');
  }
}

export const adminSaveStoreSettings = (data: Partial<StoreSettingsData>) =>
  adminRequest('PUT', '/settings/store', data);

export const adminCreatePromo = (promo: Omit<PromoCode, 'id'>) => adminRequest('POST', '/promos', promo);
export const adminUpdatePromo = (id: string, promo: Partial<PromoCode>) => adminRequest('PUT', `/promos/${id}`, promo);
export const adminTogglePromo = (id: string) => adminRequest('PATCH', `/promos/${id}/toggle`);
export const adminDeletePromo = (id: string) => adminRequest('DELETE', `/promos/${id}`);

export const adminCreatePartner = (partner: Omit<Partner, 'id'>) => adminRequest('POST', '/partners', partner);
export const adminUpdatePartner = (id: number, partner: Partial<Omit<Partner, 'id'>>) =>
  adminRequest('PUT', `/partners/${id}`, partner);
export const adminDeletePartner = (id: number) => adminRequest('DELETE', `/partners/${id}`);
