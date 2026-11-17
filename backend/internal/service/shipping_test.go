package service

import (
	"encoding/json"
	"os"
	"testing"
)

type shippingGolden struct {
	Zones map[string]struct {
		Name    string  `json:"name"`
		BaseFee float64 `json:"baseFee"`
	} `json:"zones"`
	Cases []struct {
		Zone     string  `json:"zone"`
		Subtotal float64 `json:"subtotal"`
		BaseFee  float64 `json:"baseFee"`
		Subsidy  float64 `json:"subsidy"`
		Net      float64 `json:"net"`
	} `json:"cases"`
}

// Berkas yang sama dibaca tes frontend (src/utils/shipping.test.ts): aturan ongkir Go dan TS tidak bisa berbeda diam-diam.
func TestShippingMatchesSharedGoldenFile(t *testing.T) {
	raw, err := os.ReadFile("testdata/shipping_cases.json")
	if err != nil {
		t.Fatal(err)
	}
	var g shippingGolden
	if err := json.Unmarshal(raw, &g); err != nil {
		t.Fatal(err)
	}
	if len(g.Zones) != len(shippingZones) {
		t.Fatalf("jumlah zona berbeda: berkas=%d kode=%d", len(g.Zones), len(shippingZones))
	}
	for id, want := range g.Zones {
		got, ok := shippingZones[id]
		if !ok || got.Name != want.Name || got.BaseFee != want.BaseFee {
			t.Errorf("zona %q: kode=%+v berkas=%+v", id, got, want)
		}
	}
	for _, c := range g.Cases {
		base, subsidy, net := shippingFor(c.Subtotal, shippingZones[c.Zone].BaseFee)
		if base != c.BaseFee || subsidy != c.Subsidy || net != c.Net {
			t.Errorf("%s subtotal %v: got (%v,%v,%v), want (%v,%v,%v)", c.Zone, c.Subtotal, base, subsidy, net, c.BaseFee, c.Subsidy, c.Net)
		}
	}
}
