export interface Partner {
  id: number;
  name: string;
  category: 'Pemasok / Supplier' | 'Warung & Resto' | 'Catering & Hajatan';
  description?: string;
  logoUrl?: string;
}
