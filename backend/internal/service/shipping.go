package service

// Zona & aturan ongkir. Harus identik dengan src/utils/shipping.ts di frontend.
type shippingZone struct {
	Name    string
	BaseFee float64
}

var shippingZones = map[string]shippingZone{
	"wangon-kota":          {"Wangon Kota & Sekitarnya (0 - 5 km)", 10000},
	"jatilawang-purwojati": {"Jatilawang / Purwojati (5 - 10 km)", 15000},
	"rawalo-lumbir":        {"Rawalo / Lumbir / Wangon Pinggiran (10 - 15 km)", 20000},
	"luar-area":            {"Ajibarang / Pekuncen / Luar Area (> 15 km)", 25000},
}

const (
	freeShippingMinSubtotal = 50000
	maxFreeShippingSubsidy  = 10000
)

// shippingFor mengembalikan (biaya dasar, subsidi, ongkir bersih).
func shippingFor(subtotal, baseFee float64) (float64, float64, float64) {
	subsidy := 0.0
	if subtotal >= freeShippingMinSubtotal {
		subsidy = baseFee
		if subsidy > maxFreeShippingSubsidy {
			subsidy = maxFreeShippingSubsidy
		}
	}
	return baseFee, subsidy, baseFee - subsidy
}
