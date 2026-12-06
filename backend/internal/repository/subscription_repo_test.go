package repository

import (
	"errors"
	"testing"
	"time"

	"cahaya-sayur-backend/internal/database"
	"cahaya-sayur-backend/internal/model"
	"cahaya-sayur-backend/internal/testdb"
)

func TestSubscriptionRepo(t *testing.T) {
	db := testdb.Open(t)
	if err := database.Migrate(db); err != nil {
		t.Fatal(err)
	}
	owner := &model.User{Username: "siti@example.com", Role: "customer"}
	other := &model.User{Username: "budi@example.com", Role: "customer"}
	for _, u := range []*model.User{owner, other} {
		if err := db.Create(u).Error; err != nil {
			t.Fatal(err)
		}
	}
	order := &model.Order{ID: "CS-AR-SUB1", FullName: "Siti", WhatsApp: "6281234567890", Address: "Jl. Mawar", UserID: &owner.ID}
	if err := db.Create(order).Error; err != nil {
		t.Fatal(err)
	}
	repo := NewSubscriptionRepository(db)
	sub := &model.Subscription{UserID: owner.ID, OrderID: order.ID, Weekday: 1, Active: true, CreatedAt: time.Now()}
	if err := repo.Create(sub); err != nil {
		t.Fatal(err)
	}
	if err := repo.Create(&model.Subscription{UserID: owner.ID, OrderID: order.ID, Weekday: 9, CreatedAt: time.Now()}); err == nil {
		t.Error("hari di luar 0-6 harus ditolak database")
	}

	due, err := repo.Due(1, time.Now())
	if err != nil || len(due) != 1 || due[0].FullName != "Siti" || due[0].WhatsApp != "6281234567890" || due[0].OrderID != order.ID {
		t.Fatalf("Due harus membawa nama & WA pesanan: %+v %v", due, err)
	}
	if err := repo.MarkReminded(sub.ID, time.Now()); err != nil {
		t.Fatal(err)
	}
	if due, _ := repo.Due(1, time.Now().Add(-time.Hour)); len(due) != 0 {
		t.Error("yang baru diingatkan tidak boleh muncul lagi")
	}

	if err := repo.SetActive(other.ID, sub.ID, false); !errors.Is(err, ErrNotFound) {
		t.Errorf("akun lain tidak boleh mengubah langganan: %v", err)
	}
	if err := repo.Delete(other.ID, sub.ID); !errors.Is(err, ErrNotFound) {
		t.Errorf("akun lain tidak boleh menghapus langganan: %v", err)
	}
	if err := repo.SetActive(owner.ID, sub.ID, false); err != nil {
		t.Fatal(err)
	}
	if n, _ := repo.CountActive(owner.ID); n != 0 {
		t.Errorf("langganan dijeda tidak dihitung aktif, got %d", n)
	}
	if err := db.Delete(&model.Order{}, "id = ?", order.ID).Error; err != nil {
		t.Fatal(err)
	}
	if list, _ := repo.ListByUser(owner.ID); len(list) != 0 {
		t.Errorf("hapus pesanan sumber harus menghapus langganannya: %v", list)
	}
}
