import type { InvoiceData } from '@/src/components/InvoiceModal';
import type { HajatanInvoiceData } from '@/src/components/HajatanInvoiceModal';

export interface OrderRecord {
  id: string;
  type: 'checkout' | 'hajatan';
  createdAt: string;
  status: 'PENDING' | 'DIPROSES' | 'SELESAI' | 'DIBATALKAN';
  checkoutData?: InvoiceData;
  hajatanData?: HajatanInvoiceData;
}
