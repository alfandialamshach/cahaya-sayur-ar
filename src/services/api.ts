import { Product, CategoryInfo } from '@/src/types/product';
import type { Partner } from '@/src/types/partner';
import type { PromoCode, PromoValidationResult } from '@/src/types/promo';
import type { OrderRecord } from '@/src/types/order';
import type { InvoiceData, HajatanInvoiceData } from '@/src/types/invoice';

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
  googleId?: string;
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
export async function fetchProductsFromBackend(
  search = '',
  category = '',
  sort = ''
): Promise<Product[]> {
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
    date: new Date(data.createdAt).toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }),
    fullName: data.fullName,
    whatsapp: data.whatsapp,
    address: data.address,
    subDistrict: data.subDistrict,
    city: data.city,
    deliveryTime: data.deliveryTime,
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
  };
}

export async function submitHajatanOrderToBackend(
  hajatan: HajatanInvoiceData
): Promise<HajatanInvoiceData> {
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
  items: Array<{ productId: number; category: string; price: number; quantity: number }>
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
// 5. AUTH & DASHBOARD (ADMIN & CUSTOMER GOOGLE)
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
 * Login Standar Pembeli (Email / No. HP & Kata Sandi)
 */
export async function authLoginCustomer(username: string, password: string): Promise<AuthUserResponse> {
  const res = await apiFetch(`${API_BASE_URL}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Email atau kata sandi tidak cocok');
  }

  const json = await res.json();
  return json.data;
}

/**
 * Login / Buat Akun Cepat Lewat Akun Google untuk Pembeli
 */
export async function authLoginWithGoogle(idToken: string): Promise<AuthUserResponse> {
  const res = await apiFetch(`${API_BASE_URL}/auth/google`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ idToken }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Gagal login dengan akun Google');
  }

  const json = await res.json();
  return json.data;
}

/**
 * Minta OTP Verifikasi Nomor Telepon Admin
 */
export async function adminRequestPhoneOTP(phone: string, pin: string): Promise<{
  success: boolean;
  message: string;
}> {
  const res = await apiFetch(`${API_BASE_URL}/auth/admin/request-otp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ phone, pin }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Gagal meminta kode OTP');
  }

  return res.json();
}

/**
 * Verifikasi Kode OTP Nomor Telepon Admin
 */
export async function adminVerifyPhoneOTP(phone: string, otpCode: string): Promise<AuthUserResponse> {
  const res = await apiFetch(`${API_BASE_URL}/auth/admin/verify-otp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ phone, otpCode }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Kode OTP tidak valid atau kedaluwarsa');
  }

  const json = await res.json();
  return json.data;
}

// ---- Pemetaan respons pesanan server -> OrderRecord (dipakai admin dan riwayat pembeli) ----
/* eslint-disable @typescript-eslint/no-explicit-any */
function formatOrderDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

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
      deliveryTime: item.deliveryTime,
      paymentMethod: item.paymentMethod,
      shippingZoneName: item.shippingZoneName,
      baseShippingFee: item.baseShippingFee,
      freeShippingSubsidy: item.freeShippingSubsidy,
      netShippingFee: item.netShippingFee,
      subtotal: item.subtotal,
      discountAmount: item.promoDiscount || 0,
      grandTotal: item.grandTotal,
      notes: item.notes,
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

/** Riwayat pesanan akun yang sedang masuk (dari server; tidak disimpan di browser). */
export async function fetchMyOrders(): Promise<OrderRecord[]> {
  const res = await apiFetch(`${API_BASE_URL}/account/orders`, { cache: 'no-store' });
  if (!res.ok) throw new Error('Gagal memuat riwayat pesanan');
  const data = (await res.json()).data || {};
  return sortNewestFirst([
    ...(data.orders || []).map(toCheckoutRecord),
    ...(data.hajatan || []).map(toHajatanRecord),
  ]);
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
  status: OrderRecord['status']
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

export async function adminDeleteOrder(
  id: string,
  type: 'checkout' | 'hajatan'
): Promise<void> {
  const url =
    type === 'hajatan'
      ? `${API_BASE_URL}/admin/orders/hajatan/${id}`
      : `${API_BASE_URL}/admin/orders/${id}`;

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
    tomorrowDeliveries?: Array<{
      orderId: string;
      customerName: string;
      address: string;
      slot: string;
      payment: string;
    }>;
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
  message?: string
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

interface StoreSettingsData {
  isClosed: boolean;
  closedNotice: string;
  reopenDate: string;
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
