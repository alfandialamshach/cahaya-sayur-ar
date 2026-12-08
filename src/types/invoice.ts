interface InvoiceItem {
  // Diisi server untuk pesanan checkout; dipakai fitur "Pesan Ulang".
  productId?: number;
  variantId?: string;
  name: string;
  unit: string;
  price: number;
  quantity: number;
  note?: string;
}

export interface InvoiceData {
  orderId: string;
  date: string;
  fullName: string;
  whatsapp: string;
  address: string;
  subDistrict: string;
  city: string;
  deliveryTime: string;
  /** YYYY-MM-DD; hanya ada bila batas jam pesan sudah diatur. */
  deliveryDate?: string;
  paymentMethod: string;
  items: InvoiceItem[];
  subtotal: number;
  discountAmount?: number;
  shippingZoneName: string;
  baseShippingFee: number;
  freeShippingSubsidy: number;
  netShippingFee: number;
  grandTotal: number;
  notes?: string;
  // Pembayaran online DOKU: UNPAID | PAID | FAILED (kosong untuk nota lama).
  paymentStatus?: string;
}

export interface HajatanInvoiceData {
  requestId: string;
  date: string;
  fullName: string;
  whatsapp: string;
  eventType: string;
  eventDate: string;
  eventTime: string;
  budget?: string;
  address?: string;
  requestDetails: string;
  notes?: string;
}
