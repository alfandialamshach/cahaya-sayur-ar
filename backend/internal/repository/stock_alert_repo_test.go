package repository

import (
	"testing"
	"time"

	"cahaya-sayur-backend/internal/database"
	"cahaya-sayur-backend/internal/model"
	"cahaya-sayur-backend/internal/testdb"
)

func TestStockAlertRepoDedupesPendingAndAllowsAfterNotified(t *testing.T) {
	db := testdb.Open(t)
	if err := database.Migrate(db); err != nil {
		t.Fatal(err)
	}
	p := &model.Product{Name: "Bayam", Slug: "bayam", Category: "sayuran", CategoryName: "Sayuran", Unit: "ikat"}
	if err := db.Create(p).Error; err != nil {
		t.Fatal(err)
	}
	repo := NewStockAlertRepository(db)
	add := func() {
		if err := repo.Create(&model.StockAlert{ProductID: p.ID, WhatsApp: "6281234567890", CreatedAt: time.Now()}); err != nil {
			t.Fatal(err)
		}
	}
	add()
	add() // ganda: diabaikan
	got, err := repo.Pending(p.ID)
	if err != nil || len(got) != 1 {
		t.Fatalf("permintaan ganda harus diabaikan: %v %v", got, err)
	}
	if err := repo.MarkNotified(got[0].ID); err != nil {
		t.Fatal(err)
	}
	if got, _ := repo.Pending(p.ID); len(got) != 0 {
		t.Fatalf("yang sudah dikabari tidak boleh menunggu lagi: %v", got)
	}
	add() // boleh minta lagi setelah dikabari
	if got, _ := repo.Pending(p.ID); len(got) != 1 {
		t.Fatalf("permintaan baru setelah dikabari harus tercatat: %v", got)
	}
	if err := db.Delete(&model.Product{}, p.ID).Error; err != nil {
		t.Fatal(err)
	}
	var n int64
	db.Model(&model.StockAlert{}).Count(&n)
	if n != 0 {
		t.Errorf("hapus produk harus menghapus permintaannya (ON DELETE CASCADE), sisa %d", n)
	}
}
