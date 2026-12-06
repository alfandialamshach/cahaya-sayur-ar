package repository

import (
	"testing"

	"cahaya-sayur-backend/internal/database"
	"cahaya-sayur-backend/internal/model"
	"cahaya-sayur-backend/internal/testdb"
)

// Kolom HP pada data lama bebas diisi. Baris dengan HP "korban@example.com" tidak boleh menggeser pemilik email itu.
func TestFindByUsernameOrEmailPrefersEmailOverPhoneColumn(t *testing.T) {
	db := testdb.Open(t)
	if err := database.Migrate(db); err != nil {
		t.Fatal(err)
	}
	repo := NewUserRepository(db)
	attacker := &model.User{Username: "penyerang@example.com", Email: "penyerang@example.com", Phone: "korban@example.com", Role: "customer"}
	victim := &model.User{Username: "korban@example.com", Email: "korban@example.com", Role: "customer"}
	for _, u := range []*model.User{attacker, victim} { // penyerang mendaftar lebih dulu: ID lebih kecil
		if err := repo.Create(u); err != nil {
			t.Fatal(err)
		}
	}

	got, err := repo.FindByUsernameOrEmail("korban@example.com")
	if err != nil || got.ID != victim.ID {
		t.Fatalf("harus menemukan pemilik email (id %d), got %+v err %v", victim.ID, got, err)
	}
}

func TestFindByUsernameOrEmailFindsPhoneInAnyFormat(t *testing.T) {
	db := testdb.Open(t)
	if err := database.Migrate(db); err != nil {
		t.Fatal(err)
	}
	repo := NewUserRepository(db)
	u := &model.User{Username: "siti@example.com", Email: "siti@example.com", Phone: "6281200001111", Role: "customer"}
	legacy := &model.User{Username: "lama@example.com", Email: "lama@example.com", Phone: "081200002222", Role: "customer"} // data lama, belum dinormalkan
	for _, x := range []*model.User{u, legacy} {
		if err := repo.Create(x); err != nil {
			t.Fatal(err)
		}
	}

	for ident, want := range map[string]uint{
		"081200001111": u.ID, "+62 812-0000-1111": u.ID, "6281200001111": u.ID,
		"081200002222": legacy.ID,
	} {
		got, err := repo.FindByUsernameOrEmail(ident)
		if err != nil || got.ID != want {
			t.Errorf("%q: want id %d, got %+v err %v", ident, want, got, err)
		}
	}
	if _, err := repo.FindByUsernameOrEmail("tidak-ada@example.com"); err == nil {
		t.Error("email tak dikenal harus not found")
	}
	if got, err := repo.FindByPhone("6281200001111"); err != nil || got.ID != u.ID {
		t.Errorf("FindByPhone: %+v %v", got, err)
	}
}
