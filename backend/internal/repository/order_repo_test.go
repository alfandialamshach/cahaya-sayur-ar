package repository

import (
	"fmt"
	"sync"
	"testing"
	"time"

	"cahaya-sayur-backend/internal/database"
	"cahaya-sayur-backend/internal/model"
	"cahaya-sayur-backend/internal/testdb"
)

func sp(s string) *string { return &s }

func TestSortedDeductionsOrdersByProductThenVariantWithoutMutatingInput(t *testing.T) {
	in := []StockDeduction{
		{ProductID: 2},
		{ProductID: 1, VariantID: sp("b")},
		{ProductID: 1, VariantID: sp("a")},
		{ProductID: 1},
	}
	got := sortedDeductions(in)
	want := []struct {
		id uint
		v  string
	}{{1, ""}, {1, "a"}, {1, "b"}, {2, ""}}
	for i, w := range want {
		v := ""
		if got[i].VariantID != nil {
			v = *got[i].VariantID
		}
		if got[i].ProductID != w.id || v != w.v {
			t.Fatalf("posisi %d = (%d,%q), want (%d,%q)", i, got[i].ProductID, v, w.id, w.v)
		}
	}
	if in[0].ProductID != 2 {
		t.Fatal("input tidak boleh diubah")
	}
}

// Dua pembeli memesan barang yang sama dengan urutan keranjang terbalik: tidak boleh ada yang gagal karena deadlock.
func TestConcurrentOrdersWithOppositeCartOrderDoNotDeadlock(t *testing.T) {
	db := testdb.Open(t)
	if err := database.Migrate(db); err != nil {
		t.Fatal(err)
	}
	db.Create(&model.Category{ID: "sayur", Name: "Sayur", Slug: "sayur"})
	for _, name := range []string{"Bayam", "Wortel"} {
		db.Create(&model.Product{Name: name, Slug: name, Price: 1000, Category: "sayur", CategoryName: "Sayur", Unit: "ikat", Stock: 100000})
	}
	var ids []uint
	db.Model(&model.Product{}).Order("id").Pluck("id", &ids)

	repo := NewOrderRepository(db)
	const perWorker = 60
	errs := make(chan error, 2*perWorker)
	var wg sync.WaitGroup
	for w, order := range [][]uint{{ids[0], ids[1]}, {ids[1], ids[0]}} {
		wg.Add(1)
		go func() {
			defer wg.Done()
			for i := 0; i < perWorker; i++ {
				o := &model.Order{ID: fmt.Sprintf("T-%d-%d", w, i), FullName: "x", WhatsApp: "1", Address: "x"}
				d := []StockDeduction{{ProductID: order[0], Quantity: 1}, {ProductID: order[1], Quantity: 1}}
				if err := repo.CreateOrderWithStock(o, d); err != nil {
					errs <- err
				}
			}
		}()
	}
	wg.Wait()
	close(errs)
	for err := range errs {
		t.Fatalf("pesanan gagal: %v", err)
	}
}

func TestAuditRepositoryReturnsNewestFirstWithLimit(t *testing.T) {
	db := testdb.Open(t)
	if err := database.Migrate(db); err != nil {
		t.Fatal(err)
	}
	repo := NewAuditRepository(db)
	for _, action := range []string{"A", "B", "C"} {
		if err := repo.Create(&model.AuditLog{Actor: "admin", Action: action, Status: 200}); err != nil {
			t.Fatal(err)
		}
	}
	got, err := repo.Recent(2)
	if err != nil {
		t.Fatal(err)
	}
	if len(got) != 2 || got[0].Action != "C" || got[1].Action != "B" || got[0].CreatedAt.IsZero() {
		t.Fatalf("Recent(2) = %+v", got)
	}
}

func TestOrdersStampChangesOnCreateUpdateAndDelete(t *testing.T) {
	db := testdb.Open(t)
	if err := database.Migrate(db); err != nil {
		t.Fatal(err)
	}
	repo := NewOrderRepository(db)
	stamp := func() OrdersStamp {
		st, err := repo.OrdersStamp()
		if err != nil {
			t.Fatal(err)
		}
		return st
	}

	empty := stamp()
	if empty.Count != 0 {
		t.Fatalf("awal harus kosong: %+v", empty)
	}

	o := model.Order{ID: "S1", Status: model.StatusPending, FullName: "x", WhatsApp: "1", Address: "x"}
	if err := db.Create(&o).Error; err != nil {
		t.Fatal(err)
	}
	afterCreate := stamp()
	if afterCreate.Count != 1 || !afterCreate.LatestUpdate.After(empty.LatestUpdate) {
		t.Errorf("pesanan baru harus mengubah cap: %+v -> %+v", empty, afterCreate)
	}

	if err := repo.UpdateOrderStatus("S1", model.StatusDiproses); err != nil {
		t.Fatal(err)
	}
	afterUpdate := stamp()
	if afterUpdate.Count != 1 || !afterUpdate.LatestUpdate.After(afterCreate.LatestUpdate) {
		t.Errorf("ubah status harus memajukan cap: %+v -> %+v", afterCreate, afterUpdate)
	}

	h := model.HajatanOrder{ID: "H1", Status: model.StatusPending, FullName: "x", WhatsApp: "1", EventType: "x", EventDate: "x", Address: "x", RequestDetails: "x"}
	if err := db.Create(&h).Error; err != nil {
		t.Fatal(err)
	}
	if st := stamp(); st.Count != 2 {
		t.Errorf("pesanan hajatan ikut dihitung: %+v", st)
	}

	if err := repo.DeleteOrder("S1"); err != nil {
		t.Fatal(err)
	}
	if st := stamp(); st.Count != 1 {
		t.Errorf("hapus pesanan harus mengubah jumlah: %+v", st)
	}
}

func TestMarkPaymentPaidIsFinalAndSessionIsStored(t *testing.T) {
	db := testdb.Open(t)
	if err := database.Migrate(db); err != nil {
		t.Fatal(err)
	}
	if err := db.Create(&model.Order{ID: "CS-AR-PAY", FullName: "A", WhatsApp: "0812345678", Address: "x", PaymentMethod: "DOKU"}).Error; err != nil {
		t.Fatal(err)
	}
	repo := NewOrderRepository(db)

	if err := repo.SetPaymentSession("CS-AR-PAY", "https://pay.test/x", time.Now().Add(time.Hour)); err != nil {
		t.Fatal(err)
	}
	if err := repo.MarkPayment("CS-AR-PAY", model.PaymentPaid, time.Now()); err != nil {
		t.Fatal(err)
	}
	if err := repo.MarkPayment("CS-AR-PAY", model.PaymentFailed, time.Now()); err != nil {
		t.Fatal(err)
	}
	got, err := repo.FindOrderByID("CS-AR-PAY")
	if err != nil {
		t.Fatal(err)
	}
	if got.PaymentStatus != model.PaymentPaid || got.PaidAt == nil || got.PaymentURL != "https://pay.test/x" {
		t.Fatalf("status=%s paidAt=%v url=%q", got.PaymentStatus, got.PaidAt, got.PaymentURL)
	}
}
