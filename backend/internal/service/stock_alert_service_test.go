package service

import (
	"errors"
	"strings"
	"testing"

	"cahaya-sayur-backend/internal/model"
	"cahaya-sayur-backend/internal/repository"
)

type fakeAlertRepo struct {
	repository.StockAlertRepository
	created  []model.StockAlert
	pending  []model.StockAlert
	notified []uint
}

func (r *fakeAlertRepo) Create(a *model.StockAlert) error {
	r.created = append(r.created, *a)
	return nil
}
func (r *fakeAlertRepo) Pending(uint) ([]model.StockAlert, error) { return r.pending, nil }
func (r *fakeAlertRepo) MarkNotified(id uint) error               { r.notified = append(r.notified, id); return nil }

func alertSvc(repo *fakeAlertRepo, wa *fakeWA, products map[uint]*model.Product) *StockAlertService {
	s := NewStockAlertService(repo, &fakeProductRepo{products: products}, wa, "https://toko.test")
	s.send = func(f func()) { f() }
	return s
}

func TestSubscribeOnlyForOutOfStockWithValidNumber(t *testing.T) {
	products := map[uint]*model.Product{
		1: {ID: 1, Stock: 0},
		2: {ID: 2, Stock: 5},
		3: {ID: 3, Variants: []model.ProductVariant{{Stock: 0}, {Stock: 2}}}, // salah satu varian ada
	}
	repo := &fakeAlertRepo{}
	s := alertSvc(repo, &fakeWA{}, products)
	if err := s.Subscribe(1, "0812-3456-7890"); err != nil {
		t.Fatal(err)
	}
	if len(repo.created) != 1 || repo.created[0].WhatsApp != "6281234567890" {
		t.Fatalf("nomor harus dinormalkan: %+v", repo.created)
	}
	var inv *ErrInvalid
	for name, call := range map[string]func() error{
		"stok ada":             func() error { return s.Subscribe(2, "081234567890") },
		"varian ada stok":      func() error { return s.Subscribe(3, "081234567890") },
		"produk tidak ada":     func() error { return s.Subscribe(99, "081234567890") },
		"nomor terlalu pendek": func() error { return s.Subscribe(1, "0812") },
	} {
		if err := call(); !errors.As(err, &inv) {
			t.Errorf("%s: want ErrInvalid, got %v", name, err)
		}
	}
}

func TestProductSavedNotifiesOnlyOnRestock(t *testing.T) {
	out := &model.Product{ID: 1, Name: "Bayam", Slug: "bayam", Stock: 0}
	back := &model.Product{ID: 1, Name: "Bayam", Slug: "bayam", Stock: 10}
	pending := []model.StockAlert{{ID: 7, WhatsApp: "6281"}, {ID: 8, WhatsApp: "6282"}}

	repo := &fakeAlertRepo{pending: pending}
	wa := &fakeWA{}
	alertSvc(repo, wa, nil).ProductSaved(out, back)
	if len(wa.msgs) != 2 || !strings.Contains(wa.msgs[0], "Bayam") || !strings.Contains(wa.msgs[0], "https://toko.test/produk/bayam") {
		t.Fatalf("pesan stok kembali salah: %q", wa.msgs)
	}
	if len(repo.notified) != 2 {
		t.Errorf("semua yang terkirim harus ditandai: %v", repo.notified)
	}

	for name, pair := range map[string][2]*model.Product{"tetap ada": {back, back}, "tetap habis": {out, out}, "jadi habis": {back, out}} {
		wa := &fakeWA{}
		alertSvc(&fakeAlertRepo{pending: pending}, wa, nil).ProductSaved(pair[0], pair[1])
		if len(wa.msgs) != 0 {
			t.Errorf("%s: tidak boleh mengirim pesan", name)
		}
	}
}

func TestProductSavedKeepsPendingWhenSendFails(t *testing.T) {
	repo := &fakeAlertRepo{pending: []model.StockAlert{{ID: 7, WhatsApp: "6281"}}}
	alertSvc(repo, &fakeWA{err: errors.New("gateway mati")}, nil).ProductSaved(&model.Product{ID: 1}, &model.Product{ID: 1, Stock: 1})
	if len(repo.notified) != 0 {
		t.Error("gagal kirim tidak boleh ditandai sudah dikabari")
	}
}

func TestNilStockAlertServiceIsNoop(t *testing.T) {
	var s *StockAlertService
	s.ProductSaved(&model.Product{}, &model.Product{Stock: 1})
}
