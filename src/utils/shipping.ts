export interface ShippingZone {
  id: string;
  name: string;
  distanceKm: string;
  baseFee: number;
  description: string;
}

export const SHIPPING_ZONES: ShippingZone[] = [
  {
    id: 'wangon-kota',
    name: 'Wangon Kota & Sekitarnya (0 - 5 km)',
    distanceKm: '< 5 km',
    baseFee: 10000,
    description: 'Wilayah Klapagading, Wangon, Randegan, Banteran',
  },
  {
    id: 'jatilawang-purwojati',
    name: 'Jatilawang / Purwojati (5 - 10 km)',
    distanceKm: '5 - 10 km',
    baseFee: 15000,
    description: 'Wilayah Kec. Jatilawang & Purwojati',
  },
  {
    id: 'rawalo-lumbir',
    name: 'Rawalo / Lumbir / Wangon Pinggiran (10 - 15 km)',
    distanceKm: '10 - 15 km',
    baseFee: 20000,
    description: 'Wilayah Kec. Rawalo, Lumbir, & perbatasan Ajibarang',
  },
  {
    id: 'luar-area',
    name: 'Ajibarang / Pekuncen / Luar Area (> 15 km)',
    distanceKm: '> 15 km',
    baseFee: 25000,
    description: 'Wilayah Ajibarang, Pekuncen, Banyumas Luar / Cilacap',
  },
];

export const FREE_SHIPPING_MIN_SUBTOTAL = 50000; // Minimal belanja untuk klaim Gratis Ongkir (Rp 50.000)
export const MAX_FREE_SHIPPING_SUBSIDY = 10000; // Batas maksimal subsidi potongan gratis ongkir (Rp 10.000)

export interface ShippingCalculation {
  subtotal: number;
  zone: ShippingZone;
  baseFee: number;
  isEligibleForFreeShipping: boolean;
  freeShippingSubsidy: number;
  netShippingFee: number;
  excessShippingFee: number; // Biaya ongkir tambahan jika melebihi batas subsidi gratis ongkir
  amountNeededForFreeShipping: number;
}

export function calculateShipping(subtotal: number, zoneId: string = 'wangon-kota'): ShippingCalculation {
  const selectedZone = SHIPPING_ZONES.find((z) => z.id === zoneId) || SHIPPING_ZONES[0];

  if (subtotal === 0) {
    return {
      subtotal: 0,
      zone: selectedZone,
      baseFee: 0,
      isEligibleForFreeShipping: false,
      freeShippingSubsidy: 0,
      netShippingFee: 0,
      excessShippingFee: 0,
      amountNeededForFreeShipping: FREE_SHIPPING_MIN_SUBTOTAL,
    };
  }

  const baseFee = selectedZone.baseFee;
  const isEligibleForFreeShipping = subtotal >= FREE_SHIPPING_MIN_SUBTOTAL;

  // Jika belanja >= Rp 50.000, mendapatkan subsidi potongan ongkir hingga Rp 10.000
  const freeShippingSubsidy = isEligibleForFreeShipping
    ? Math.min(baseFee, MAX_FREE_SHIPPING_SUBSIDY)
    : 0;

  // Biaya ongkir bersih yang wajib dibayar
  const netShippingFee = Math.max(0, baseFee - freeShippingSubsidy);
  const excessShippingFee = isEligibleForFreeShipping ? netShippingFee : 0;
  const amountNeededForFreeShipping = Math.max(0, FREE_SHIPPING_MIN_SUBTOTAL - subtotal);

  return {
    subtotal,
    zone: selectedZone,
    baseFee,
    isEligibleForFreeShipping,
    freeShippingSubsidy,
    netShippingFee,
    excessShippingFee,
    amountNeededForFreeShipping,
  };
}
