package service

import (
	"errors"
	"testing"

	"cahaya-sayur-backend/internal/model"
)

func promoSvc(p *model.PromoCode) PromoService {
	return NewPromoService(&fakePromoRepo{promos: map[string]*model.PromoCode{p.Code: p}})
}

func TestValidatePromo(t *testing.T) {
	pid := uint(7)
	items := []model.PromoItemRequest{
		{ProductID: 7, Category: "sayuran", Price: 10000, Quantity: 2},    // 20.000
		{ProductID: 8, Category: "bumbu-dapur", Price: 5000, Quantity: 2}, // 10.000
	}
	cases := []struct {
		name     string
		promo    model.PromoCode
		subtotal float64
		wantOK   bool
		want     float64
	}{
		{"persen semua produk", model.PromoCode{Code: "A", DiscountType: "percentage", DiscountValue: 10, IsActive: true, ApplicableScope: "all"}, 30000, true, 3000},
		{"persen dibulatkan ke bawah (tanpa pecahan rupiah)", model.PromoCode{Code: "A", DiscountType: "percentage", DiscountValue: 15, IsActive: true, ApplicableScope: "all"}, 10333, true, 1549},
		{"tetap dibatasi nilai belanja", model.PromoCode{Code: "A", DiscountType: "fixed", DiscountValue: 99999, IsActive: true, ApplicableScope: "all"}, 30000, true, 30000},
		{"khusus kategori", model.PromoCode{Code: "A", DiscountType: "percentage", DiscountValue: 50, IsActive: true, ApplicableScope: "category", ApplicableCategory: "bumbu-dapur"}, 30000, true, 5000},
		{"khusus produk", model.PromoCode{Code: "A", DiscountType: "percentage", DiscountValue: 10, IsActive: true, ApplicableScope: "product", ApplicableProductID: &pid}, 30000, true, 2000},
		{"di bawah minimal belanja", model.PromoCode{Code: "A", DiscountType: "fixed", DiscountValue: 1000, MinSubtotal: 50000, IsActive: true, ApplicableScope: "all"}, 30000, false, 0},
		{"tidak aktif", model.PromoCode{Code: "A", DiscountType: "fixed", DiscountValue: 1000, IsActive: false, ApplicableScope: "all"}, 30000, false, 0},
		{"kategori tak ada di keranjang", model.PromoCode{Code: "A", DiscountType: "fixed", DiscountValue: 1000, IsActive: true, ApplicableScope: "category", ApplicableCategory: "paket-hemat"}, 30000, false, 0},
	}
	for _, c := range cases {
		res, err := promoSvc(&c.promo).ValidatePromo(model.PromoValidateRequest{Code: "A", Subtotal: c.subtotal, Items: items})
		if err != nil {
			t.Fatalf("%s: %v", c.name, err)
		}
		if res.IsValid != c.wantOK || res.DiscountAmount != c.want {
			t.Errorf("%s: got valid=%v diskon=%v, want valid=%v diskon=%v", c.name, res.IsValid, res.DiscountAmount, c.wantOK, c.want)
		}
	}
}

func TestCreateAndUpdatePromoRejectUnknownDiscountType(t *testing.T) {
	svc := NewPromoService(&fakePromoRepo{promos: map[string]*model.PromoCode{}})
	for _, typ := range []string{"PERCENTAGE", "", "persen"} {
		p := &model.PromoCode{Code: "X", DiscountType: typ, DiscountValue: 10}
		var e *ErrInvalid
		if err := svc.CreatePromo(p); !errors.As(err, &e) {
			t.Errorf("CreatePromo(%q): want ErrInvalid, got %v", typ, err)
		}
		if err := svc.UpdatePromo(p); !errors.As(err, &e) {
			t.Errorf("UpdatePromo(%q): want ErrInvalid, got %v", typ, err)
		}
	}
	for _, typ := range []string{"percentage", "fixed"} {
		if err := validateDiscount(&model.PromoCode{DiscountType: typ, DiscountValue: 10}); err != nil {
			t.Errorf("%s valid ditolak: %v", typ, err)
		}
	}
}
