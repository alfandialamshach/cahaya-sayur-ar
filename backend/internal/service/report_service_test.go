package service

import (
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
