export interface PromoCode {
  id: string;
  code: string;
  discountType: 'percentage' | 'fixed';
  discountValue: number; // e.g., 10 for 10% or 5000 for Rp 5.000
  minSubtotal: number;
  isActive: boolean;
  description: string;
  applicableScope?: 'all' | 'category' | 'product';
  applicableCategory?: string; // e.g., 'sayuran'
  applicableProductId?: number; // e.g., 1 (Bayam Segar Hydroponik)
  applicableProductName?: string; // e.g., "Bayam Segar Hydroponik"
}

export interface PromoValidationResult {
  isValid: boolean;
  message: string;
  discountAmount: number;
  promo?: PromoCode;
}
