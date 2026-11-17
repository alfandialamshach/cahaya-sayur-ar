package service

import (
	"errors"
	"strings"
	"testing"

	"cahaya-sayur-backend/internal/model"
	"cahaya-sayur-backend/internal/repository"
)

type fakeOrderRepo struct {
	repository.OrderRepository
	created    *model.Order
	deductions []repository.StockDeduction
	stored     map[string]*model.Order
	failStock  bool
}

func (r *fakeOrderRepo) CreateOrderWithStock(o *model.Order, d []repository.StockDeduction) error {
	if r.failStock {
		return &repository.InsufficientStockError{Name: d[0].Name}
	}
	r.created, r.deductions = o, d
	if r.stored == nil {
		r.stored = map[string]*model.Order{}
	}
	r.stored[o.ID] = o
	return nil
}
func (r *fakeOrderRepo) FindOrderByID(id string) (*model.Order, error) {
	if o, ok := r.stored[id]; ok {
		return o, nil
	}
	return nil, errors.New("not found")
}

type fakeProductRepo struct {
	repository.ProductRepository
	products map[uint]*model.Product
}

func (r *fakeProductRepo) FindByID(id uint) (*model.Product, error) {
	if p, ok := r.products[id]; ok {
		return p, nil
	}
	return nil, errors.New("not found")
}

func (r *fakeProductRepo) FindByIDs(ids []uint) (map[uint]*model.Product, error) {
	out := map[uint]*model.Product{}
	for _, id := range ids {
		if p, ok := r.products[id]; ok {
			out[id] = p
		}
	}
	return out, nil
}

type fakePromoRepo struct {
	repository.PromoRepository
	promos map[string]*model.PromoCode
}

func (r *fakePromoRepo) FindByCode(code string) (*model.PromoCode, error) {
	if p, ok := r.promos[strings.ToUpper(code)]; ok {
		return p, nil
	}
	return nil, errors.New("not found")
}

func newTestOrders() (OrderService, *fakeOrderRepo) {
	prods := &fakeProductRepo{products: map[uint]*model.Product{
		1: {ID: 1, Name: "Bayam", Price: 5000, Unit: "ikat", Category: "sayuran", Stock: 10},
		2: {ID: 2, Name: "Cabai", Price: 30000, Unit: "kg", Category: "bumbu-dapur", Stock: 10,
			Variants: []model.ProductVariant{{ID: "v250", ProductID: 2, Name: "250 gram", Price: 9000, Unit: "250 gram"}}},
	}}
	promos := &fakePromoRepo{promos: map[string]*model.PromoCode{
		"SEGAR10": {Code: "SEGAR10", DiscountType: "percentage", DiscountValue: 10, IsActive: true, ApplicableScope: "all"},
	}}
	orders := &fakeOrderRepo{}
	return NewOrderService(orders, prods, NewPromoService(promos)), orders
}

func baseReq() model.CreateOrderRequest {
	return model.CreateOrderRequest{
		FullName: "Siti", WhatsApp: "0812-3456-7890", Address: "Jl. Mawar 1",
		ShippingZoneID: "wangon-kota",
		Items:          []model.CreateOrderItemRequest{{ProductID: 1, Quantity: 2}},
	}
}

func TestCreateOrderUsesServerPrices(t *testing.T) {
	svc, repo := newTestOrders()
	vid := "v250"
	req := baseReq()
	req.Items = []model.CreateOrderItemRequest{
		{ProductID: 1, Quantity: 2},                  // 2 x 5000 = 10000
		{ProductID: 2, VariantID: &vid, Quantity: 1}, // 9000
	}
	o, err := svc.CreateOrder(req)
	if err != nil {
		t.Fatal(err)
	}
	if o.Subtotal != 19000 {
		t.Errorf("subtotal = %v, want 19000", o.Subtotal)
	}
	// belanja < 50.000 → tanpa subsidi, ongkir penuh zona wangon-kota
	if o.NetShippingFee != 10000 || o.FreeShippingSubsidy != 0 || o.GrandTotal != 29000 {
		t.Errorf("ongkir/total salah: %+v", o)
	}
	if o.Status != model.StatusPending || !strings.HasPrefix(o.ID, "CS-AR-") {
		t.Errorf("status/ID salah: %s %s", o.Status, o.ID)
	}
	if len(repo.deductions) != 2 || repo.deductions[1].VariantID == nil {
		t.Errorf("stok harus dikurangi per baris, varian untuk produk 2: %+v", repo.deductions)
	}
}

func TestCreateOrderFreeShippingSubsidyAndPromo(t *testing.T) {
	svc, _ := newTestOrders()
	req := baseReq()
	req.ShippingZoneID = "luar-area"                                        // ongkir 25.000
	req.Items = []model.CreateOrderItemRequest{{ProductID: 2, Quantity: 2}} // 60.000
	req.PromoCode = "segar10"
	o, err := svc.CreateOrder(req)
	if err != nil {
		t.Fatal(err)
	}
	// subsidi max 10.000 → ongkir bersih 15.000; diskon 10% = 6.000
	if o.FreeShippingSubsidy != 10000 || o.NetShippingFee != 15000 || o.PromoDiscount != 6000 || o.GrandTotal != 69000 {
		t.Errorf("hitungan salah: %+v", o)
	}
}

func TestCreateOrderRejectsBadInput(t *testing.T) {
	svc, _ := newTestOrders()
	vid := "tidak-ada"
	cases := map[string]func(*model.CreateOrderRequest){
		"produk tak ada": func(r *model.CreateOrderRequest) { r.Items[0].ProductID = 99 },
		"varian tak ada": func(r *model.CreateOrderRequest) {
			r.Items = []model.CreateOrderItemRequest{{ProductID: 2, VariantID: &vid, Quantity: 1}}
		},
		"zona tak dikenal": func(r *model.CreateOrderRequest) { r.ShippingZoneID = "bulan" },
		"promo tak ada":    func(r *model.CreateOrderRequest) { r.PromoCode = "PALSU" },
		"wa tak valid":     func(r *model.CreateOrderRequest) { r.WhatsApp = "123" },
	}
	for name, mutate := range cases {
		req := baseReq()
		mutate(&req)
		_, err := svc.CreateOrder(req)
		var inv *ErrOrderInvalid
		if !errors.As(err, &inv) {
			t.Errorf("%s: harus ErrOrderInvalid, got %v", name, err)
		}
	}
}

func TestCreateOrderInsufficientStock(t *testing.T) {
	svc, repo := newTestOrders()
	repo.failStock = true
	_, err := svc.CreateOrder(baseReq())
	var inv *ErrOrderInvalid
	if !errors.As(err, &inv) || !strings.Contains(inv.Msg, "stok") {
		t.Errorf("stok habis harus ErrOrderInvalid, got %v", err)
	}
}

func TestTrackOrderRequiresMatchingPhone(t *testing.T) {
	svc, _ := newTestOrders()
	o, err := svc.CreateOrder(baseReq())
	if err != nil {
		t.Fatal(err)
	}
	if _, err := svc.TrackOrder(o.ID, "+62 812 3456 7890"); err != nil {
		t.Errorf("nomor cocok (format beda) harus lolos: %v", err)
	}
	for _, wa := range []string{"", "081200000000"} {
		if _, err := svc.TrackOrder(o.ID, wa); err == nil {
			t.Errorf("nomor %q harus ditolak", wa)
		}
	}
	if _, err := svc.TrackOrder("CS-AR-TIDAKADA", "081234567890"); err == nil {
		t.Error("ID tak ada harus ditolak")
	}
}
