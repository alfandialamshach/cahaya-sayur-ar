package service

import (
	"fmt"
	"strings"
	"testing"
	"time"

	"cahaya-sayur-backend/internal/database"
	"cahaya-sayur-backend/internal/model"
	"cahaya-sayur-backend/internal/testdb"
)

func TestDailySummarySkipsCancelledAndSortsTopProducts(t *testing.T) {
	db := testdb.Open(t)
	if err := database.Migrate(db); err != nil {
		t.Fatal(err)
	}
	loc, err := time.LoadLocation("Asia/Jakarta")
	if err != nil {
		loc = time.Local // sama dengan cadangan di GetDailySummary
	}
	now := time.Now().In(loc)

	item := func(name string, total float64) model.OrderItem {
		return model.OrderItem{ProductName: name, Unit: "kg", Price: total, Quantity: 1, Subtotal: total}
	}
	orders := []model.Order{
		{ID: "A", Status: model.StatusSelesai, PaymentMethod: "QRIS", GrandTotal: 30000, Items: []model.OrderItem{item("Wortel", 20000), item("Bayam", 10000)}},
		{ID: "B", Status: model.StatusDibatalkan, PaymentMethod: "QRIS", GrandTotal: 900000, Items: []model.OrderItem{item("Daging", 900000)}},
		{ID: "C", Status: model.StatusPending, PaymentMethod: "COD", GrandTotal: 15000, Items: []model.OrderItem{item("Kol", 15000)}},
	}
	for _, o := range orders {
		o.FullName, o.WhatsApp, o.Address, o.CreatedAt = "x", "1", "x", now
		if err := db.Create(&o).Error; err != nil {
			t.Fatal(err)
		}
	}

	// Urutan map acak: ulangi agar tes pasti gagal bila pengurutan hilang.
	for i := 0; i < 20; i++ {
		s, err := NewReportService(db).GetDailySummary(now)
		if err != nil {
			t.Fatal(err)
		}
		if s.TotalOrders != 2 || s.TotalRevenue != 45000 || s.CashPayment != 15000 || s.DigitalPayment != 30000 {
			t.Fatalf("pesanan batal ikut terhitung: %+v", s)
		}
		var names []string
		for _, p := range s.TopProducts {
			names = append(names, p.Name)
		}
		if len(names) != 3 || names[0] != "Wortel" || names[1] != "Kol" || names[2] != "Bayam" {
			t.Fatalf("urutan produk terlaris = %v, want [Wortel Kol Bayam]", names)
		}
	}
}

func TestDailySummaryLowStockCountsVariantsNotStaleProductStock(t *testing.T) {
	db := testdb.Open(t)
	if err := database.Migrate(db); err != nil {
		t.Fatal(err)
	}
	mk := func(slug, name string, stock int, variants ...model.ProductVariant) {
		p := model.Product{Name: name, Slug: slug, Price: 1000, Category: "sayuran", CategoryName: "Sayuran", Unit: "ikat", Stock: stock, Variants: variants}
		if err := db.Create(&p).Error; err != nil {
			t.Fatal(err)
		}
	}
	mk("kol", "Kol", 3)        // tanpa varian, menipis: dilaporkan
	mk("wortel", "Wortel", 50) // tanpa varian, aman: tidak
	mk("bayam", "Bayam", 2,    // stok produk basi (2) harus diabaikan; varian yang menentukan
		model.ProductVariant{ID: "bayam-250", Name: "250g", Unit: "g", Price: 1000, Stock: 1},
		model.ProductVariant{ID: "bayam-1kg", Name: "1kg", Unit: "kg", Price: 3000, Stock: 40})

	s, err := NewReportService(db).GetDailySummary(time.Now())
	if err != nil {
		t.Fatal(err)
	}
	var got []string
	for _, l := range s.LowStockProducts {
		got = append(got, l.Name)
	}
	want := []string{"Bayam (250g)", "Kol"} // terurut dari stok terkecil
	if len(got) != 2 || got[0] != want[0] || got[1] != want[1] {
		t.Errorf("stok menipis = %v, want %v", got, want)
	}
}

func TestDailySummaryShowsActiveOrderTotalAndMoreLine(t *testing.T) {
	db := testdb.Open(t)
	if err := database.Migrate(db); err != nil {
		t.Fatal(err)
	}
	base := time.Now().Add(-48 * time.Hour)
	for i := 0; i < 11; i++ {
		o := model.Order{ID: fmt.Sprintf("P%02d", i), Status: model.StatusPending, FullName: "x", WhatsApp: "1", Address: "x", PaymentMethod: "COD", CreatedAt: base.Add(time.Duration(i) * time.Minute)}
		if err := db.Create(&o).Error; err != nil {
			t.Fatal(err)
		}
	}
	done := model.Order{ID: "DONE", Status: model.StatusSelesai, FullName: "x", WhatsApp: "1", Address: "x", PaymentMethod: "COD", CreatedAt: base}
	if err := db.Create(&done).Error; err != nil {
		t.Fatal(err)
	}

	s, err := NewReportService(db).GetDailySummary(time.Now())
	if err != nil {
		t.Fatal(err)
	}
	if s.ActiveOrdersTotal != 11 || len(s.ActiveOrders) != 8 {
		t.Fatalf("total %d / dirinci %d, want 11 / 8", s.ActiveOrdersTotal, len(s.ActiveOrders))
	}
	if s.ActiveOrders[0].OrderID != "P00" {
		t.Errorf("harus terlama dulu, got %s", s.ActiveOrders[0].OrderID)
	}
	if !strings.Contains(s.FormattedWAMessage, "8 TERLAMA DARI 11") || !strings.Contains(s.FormattedWAMessage, "dan 3 pesanan lain") {
		t.Errorf("pesan WA tidak memuat total dan sisa:\n%s", s.FormattedWAMessage)
	}
}
