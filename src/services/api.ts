import { Product } from '@/src/types/product';
import { PromoCode, PromoValidationResult } from '@/src/store/promoStore';
import { Partner } from '@/src/store/partnerStore';
import { OrderRecord } from '@/src/store/orderStore';
import { InvoiceData } from '@/src/components/InvoiceModal';
import { HajatanInvoiceData } from '@/src/components/HajatanInvoiceModal';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8080/api/v1';

function getAuthHeader(): Record<string, string> {
  if (typeof window === 'undefined') return {};
  const token = sessionStorage.getItem('cahaya_admin_jwt');
  return token ? { Authorization: `Bearer ${token}` } : {};
}

export function getCustomerAuthHeader(): Record<string, string> {
  if (typeof window === 'undefined') return {};
  const token = sessionStorage.getItem('cahaya_customer_jwt');
  return token ? { Authorization: `Bearer ${token}` } : {};
}

/**
 * Verifikasi apakah sesi JWT Admin saat ini valid dan memiliki role 'admin'
 */
export async function verifyAdminSession(): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  const token = sessionStorage.getItem('cahaya_admin_jwt');
  if (!token) {
    sessionStorage.removeItem('cahaya_admin_auth');
    return false;
  }
  try {
    const res = await fetch(`${API_BASE_URL}/admin/auth/me`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store',
    });
    if (!res.ok) {
      sessionStorage.removeItem('cahaya_admin_auth');
      sessionStorage.removeItem('cahaya_admin_jwt');
      return false;
    }
    const json = await res.json();
    return json.data?.role === 'admin';
  } catch {
    // Fallback toleran jika backend sedang offline di sandbox lokal
    return sessionStorage.getItem('cahaya_admin_auth') === 'true';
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

  const res = await fetch(`${API_BASE_URL}/products?${params.toString()}`, {
    cache: 'no-store',
  });
  if (!res.ok) throw new Error('Gagal memuat produk dari server');
  const json = await res.json();
  return json.data || [];
}

export async function fetchProductBySlugFromBackend(slug: string): Promise<Product | null> {
  const res = await fetch(`${API_BASE_URL}/products/${slug}`, {
    cache: 'no-store',
  });
  if (!res.ok) return null;
  const json = await res.json();
  return json.data || null;
}

// ==========================================
// 2. CHECKOUT & ORDERS (PUBLIC)
// ==========================================
export async function submitCheckoutOrderToBackend(invoice: InvoiceData): Promise<InvoiceData> {
  const res = await fetch(`${API_BASE_URL}/orders`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      id: invoice.orderId,
      fullName: invoice.fullName,
      whatsapp: invoice.whatsapp,
      address: invoice.address,
      subDistrict: invoice.subDistrict,
      city: invoice.city,
      deliveryTime: invoice.deliveryTime,
      paymentMethod: invoice.paymentMethod,
      shippingZoneName: invoice.shippingZoneName,
      baseShippingFee: invoice.baseShippingFee,
      freeShippingSubsidy: invoice.freeShippingSubsidy,
      netShippingFee: invoice.netShippingFee,
      subtotal: invoice.subtotal,
      grandTotal: invoice.grandTotal,
      notes: invoice.notes,
      items: invoice.items.map((item) => ({
        name: item.name,
        unit: item.unit,
        price: item.price,
        quantity: item.quantity,
        subtotal: item.price * item.quantity,
      })),
    }),
  });

  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.error || 'Gagal menyimpan pesanan');
  }

  const json = await res.json();
  return json.data;
}

export async function submitHajatanOrderToBackend(
  hajatan: HajatanInvoiceData
): Promise<HajatanInvoiceData> {
  const res = await fetch(`${API_BASE_URL}/orders/hajatan`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      id: hajatan.requestId,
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
    const err = await res.json();
    throw new Error(err.error || 'Gagal mengirim pesanan hajatan');
  }

  const json = await res.json();
  return json.data;
}

// ==========================================
// 3. VOUCHER & PROMO (PUBLIC)
// ==========================================
export async function fetchPromosFromBackend(): Promise<PromoCode[]> {
  const res = await fetch(`${API_BASE_URL}/promos`, { cache: 'no-store' });
  if (!res.ok) return [];
  const json = await res.json();
  return json.data || [];
}

export async function validatePromoCodeWithBackend(
  code: string,
  subtotal: number,
  items: Array<{ productId: number; category: string; price: number; quantity: number }>
): Promise<PromoValidationResult> {
  const res = await fetch(`${API_BASE_URL}/promos/validate`, {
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
// 4. MITRA & PENGATURAN TOKO (PUBLIC)
// ==========================================
export async function fetchPartnersFromBackend(): Promise<Partner[]> {
  const res = await fetch(`${API_BASE_URL}/partners`, { cache: 'no-store' });
  if (!res.ok) return [];
  const json = await res.json();
  return json.data || [];
}

export async function fetchStoreSettingsFromBackend(): Promise<{
  isClosed: boolean;
  closedNotice: string;
  reopenDate: string;
}> {
  const res = await fetch(`${API_BASE_URL}/settings/store`, { cache: 'no-store' });
  if (!res.ok) {
    return {
      isClosed: false,
      closedNotice: '',
      reopenDate: '',
    };
  }
  const json = await res.json();
  return json.data;
}

// ==========================================
// 5. AUTH & DASHBOARD (ADMIN & CUSTOMER GOOGLE)
// ==========================================
export interface GoogleAuthPayload {
  googleId: string;
  email: string;
  name: string;
  avatar?: string;
}

export interface AuthUserResponse {
  token: string;
  user: {
    id: number;
    username: string;
    fullName: string;
    email: string;
    avatar?: string;
    googleId?: string;
    phone?: string;
    role: 'customer' | 'admin';
  };
  message?: string;
}

export interface RegisterPayload {
  fullName: string;
  email: string;
  password: string;
  phone?: string;
}

/**
 * Pendaftaran Akun Pembeli Standar (Register Form)
 */
export async function authRegisterCustomer(payload: RegisterPayload): Promise<AuthUserResponse> {
  const res = await fetch(`${API_BASE_URL}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Pendaftaran gagal. Silakan periksa kembali data Anda.');
  }

  const json = await res.json();
  const token = json.data?.token;
  if (token && typeof window !== 'undefined') {
    sessionStorage.setItem('cahaya_customer_jwt', token);
  }
  return json.data;
}

/**
 * Login Standar Pembeli (Email / No. HP & Kata Sandi)
 */
export async function authLoginCustomer(username: string, password: string): Promise<AuthUserResponse> {
  const res = await fetch(`${API_BASE_URL}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Email atau kata sandi tidak cocok');
  }

  const json = await res.json();
  const token = json.data?.token;
  if (token && typeof window !== 'undefined') {
    sessionStorage.setItem('cahaya_customer_jwt', token);
  }
  return json.data;
}

/**
 * Login / Buat Akun Cepat Lewat Akun Google untuk Pembeli
 */
export async function authLoginWithGoogle(payload: GoogleAuthPayload): Promise<AuthUserResponse> {
  const res = await fetch(`${API_BASE_URL}/auth/google`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Gagal login dengan akun Google');
  }

  const json = await res.json();
  const token = json.data?.token;
  if (token && typeof window !== 'undefined') {
    sessionStorage.setItem('cahaya_customer_jwt', token);
  }
  return json.data;
}

/**
 * Minta OTP Verifikasi Nomor Telepon Admin
 */
export async function adminRequestPhoneOTP(phone: string, pin: string): Promise<{
  success: boolean;
  message: string;
  waUrl?: string;
  devCode?: string;
}> {
  const res = await fetch(`${API_BASE_URL}/auth/admin/request-otp`, {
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
  const res = await fetch(`${API_BASE_URL}/auth/admin/verify-otp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ phone, otpCode }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || 'Kode OTP tidak valid atau kedaluwarsa');
  }

  const json = await res.json();
  const token = json.data?.token;
  if (token && typeof window !== 'undefined') {
    sessionStorage.setItem('cahaya_admin_jwt', token);
  }
  return json.data;
}

export async function loginAdminToBackend(username: string, password: string): Promise<string> {
  const res = await fetch(`${API_BASE_URL}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });

  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.error || 'Username atau password salah');
  }

  const json = await res.json();
  const token = json.data?.token;
  if (token && typeof window !== 'undefined') {
    sessionStorage.setItem('cahaya_admin_jwt', token);
  }
  return token;
}

export async function adminFetchOrders(status = '', search = ''): Promise<OrderRecord[]> {
  const params = new URLSearchParams();
  if (status && status !== 'ALL') params.set('status', status);
  if (search) params.set('search', search);

  // Ambil kedua jenis order: checkout & hajatan
  const [checkoutRes, hajatanRes] = await Promise.all([
    fetch(`${API_BASE_URL}/admin/orders?${params.toString()}`, {
      headers: getAuthHeader(),
      cache: 'no-store',
    }),
    fetch(`${API_BASE_URL}/admin/orders/hajatan?${params.toString()}`, {
      headers: getAuthHeader(),
      cache: 'no-store',
    }),
  ]);

  const orders: OrderRecord[] = [];

  if (checkoutRes.ok) {
    const json = await checkoutRes.json();
    const list = json.data || [];
    for (const item of list) {
      orders.push({
        id: item.id,
        type: 'checkout',
        createdAt: item.createdAt,
        status: item.status,
        checkoutData: {
          orderId: item.id,
          date: item.createdAt,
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
          grandTotal: item.grandTotal,
          notes: item.notes,
          items: item.items || [],
        },
      });
    }
  }

  if (hajatanRes.ok) {
    const json = await hajatanRes.json();
    const list = json.data || [];
    for (const item of list) {
      orders.push({
        id: item.id,
        type: 'hajatan',
        createdAt: item.createdAt,
        status: item.status,
        hajatanData: {
          requestId: item.id,
          date: item.createdAt,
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
      });
    }
  }

  // Sort urut waktu terbaru
  return orders.sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );
}

export async function adminUpdateOrderStatus(
  id: string,
  type: 'checkout' | 'hajatan',
  status: OrderRecord['status']
): Promise<boolean> {
  const url =
    type === 'hajatan'
      ? `${API_BASE_URL}/admin/orders/hajatan/${id}/status`
      : `${API_BASE_URL}/admin/orders/${id}/status`;

  const res = await fetch(url, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      ...getAuthHeader(),
    },
    body: JSON.stringify({ status }),
  });

  return res.ok;
}

export async function adminDeleteOrder(
  id: string,
  type: 'checkout' | 'hajatan'
): Promise<boolean> {
  const url =
    type === 'hajatan'
      ? `${API_BASE_URL}/admin/orders/hajatan/${id}`
      : `${API_BASE_URL}/admin/orders/${id}`;

  const res = await fetch(url, {
    method: 'DELETE',
    headers: getAuthHeader(),
  });

  return res.ok;
}

export interface CustomerStat {
  fullName: string;
  whatsapp: string;
  address: string;
  totalOrders: number;
  totalSpent: number;
  lastOrderAt: string;
}

export async function adminFetchCustomerCRM(): Promise<CustomerStat[]> {
  const res = await fetch(`${API_BASE_URL}/admin/customers`, {
    headers: getAuthHeader(),
    cache: 'no-store',
  });
  if (!res.ok) return [];
  const json = await res.json();
  return json.data || [];
}

export async function adminSaveStoreSettings(
  isClosed: boolean,
  closedNotice: string,
  reopenDate: string
): Promise<boolean> {
  const res = await fetch(`${API_BASE_URL}/admin/settings/store`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      ...getAuthHeader(),
    },
    body: JSON.stringify({ isClosed, closedNotice, reopenDate }),
  });
  return res.ok;
}

export async function adminCreateProduct(product: Partial<Product>): Promise<Product | null> {
  const res = await fetch(`${API_BASE_URL}/admin/products`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...getAuthHeader(),
    },
    body: JSON.stringify(product),
  });
  if (!res.ok) return null;
  const json = await res.json();
  return json.data;
}

export async function adminUpdateProduct(id: number, product: Partial<Product>): Promise<Product | null> {
  const res = await fetch(`${API_BASE_URL}/admin/products/${id}`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      ...getAuthHeader(),
    },
    body: JSON.stringify(product),
  });
  if (!res.ok) return null;
  const json = await res.json();
  return json.data;
}

export async function adminDeleteProduct(id: number): Promise<boolean> {
  const res = await fetch(`${API_BASE_URL}/admin/products/${id}`, {
    method: 'DELETE',
    headers: getAuthHeader(),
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
  const res = await fetch(`${API_BASE_URL}/admin/reports/daily-summary${query}`, {
    headers: getAuthHeader(),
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
  const res = await fetch(`${API_BASE_URL}/admin/reports/send-wa`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...getAuthHeader(),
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

// ==============================================================================
// Standard API Aliases (Mengikuti Standar Penamaan IT Software Engineering)
// ==============================================================================
export const fetchProducts = fetchProductsFromBackend;
export const fetchProductBySlug = fetchProductBySlugFromBackend;
export const createCheckoutOrder = submitCheckoutOrderToBackend;
export const createHajatanOrder = submitHajatanOrderToBackend;
export const fetchPromos = fetchPromosFromBackend;
export const validatePromoCode = validatePromoCodeWithBackend;
export const fetchPartners = fetchPartnersFromBackend;
export const fetchStoreSettings = fetchStoreSettingsFromBackend;
export const loginAdmin = loginAdminToBackend;
export const fetchAdminOrders = adminFetchOrders;
export const updateAdminOrderStatus = adminUpdateOrderStatus;
export const deleteAdminOrder = adminDeleteOrder;
export const fetchCustomerCRM = adminFetchCustomerCRM;
export const updateStoreSettings = adminSaveStoreSettings;
export const createAdminProduct = adminCreateProduct;
export const updateAdminProduct = adminUpdateProduct;
export const deleteAdminProduct = adminDeleteProduct;
export const fetchDailySummary = adminFetchDailySummary;
export const sendDailySummaryWA = adminSendDailySummaryWA;



