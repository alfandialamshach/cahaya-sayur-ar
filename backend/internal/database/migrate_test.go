package database

import (
	"testing"

	"cahaya-sayur-backend/internal/model"
	"cahaya-sayur-backend/internal/testdb"
)

func TestMigrateAppliesOnceAndIsIdempotent(t *testing.T) {
	db := testdb.Open(t)
	for i := range 2 {
		if err := Migrate(db); err != nil {
			t.Fatalf("Migrate #%d: %v", i+1, err)
		}
	}
	var applied int64
	db.Model(&schemaMigration{}).Count(&applied)
	if applied != int64(len(migrations)) {
		t.Errorf("tercatat %d migrasi, want %d", applied, len(migrations))
	}
	for _, table := range []string{"users", "products", "orders", "order_items", "promo_codes", "partners"} {
		if !db.Migrator().HasTable(table) {
			t.Errorf("tabel %s tidak ada", table)
		}
	}
}

func TestMigrationIDsAreUniqueAndOrdered(t *testing.T) {
	seen := map[string]bool{}
	prev := ""
	for _, m := range migrations {
		if seen[m.ID] || m.ID <= prev {
			t.Fatalf("ID migrasi harus unik dan menaik: %s", m.ID)
		}
		seen[m.ID], prev = true, m.ID
	}
}

func TestNormalizeUserPhonesCleansLegacyDataAndIsIdempotent(t *testing.T) {
	db := testdb.Open(t)
	if err := Migrate(db); err != nil {
		t.Fatal(err)
	}
	mk := func(username, ph string) {
		u := model.User{Username: username, Email: username, Phone: ph, Role: "customer"}
		if err := db.Create(&u).Error; err != nil {
			t.Fatal(err)
		}
	}
	mk("a", "081200001111")       // mentah -> 62...
	mk("b", "+62 812-0000-1111")  // duplikat setelah dinormalkan -> dikosongkan
	mk("c", "korban@example.com") // teks bebas (celah pembajakan login) -> dikosongkan
	mk("d", "0899999999999")      // nomor lain -> 62...
	mk("e", "12345")              // terlalu pendek -> dikosongkan
	mk("f", "")                   // kosong tetap kosong

	for i := 0; i < 2; i++ { // dua kali: harus idempoten
		if err := normalizeUserPhones(db); err != nil {
			t.Fatal(err)
		}
		got := map[string]string{}
		var users []model.User
		db.Find(&users)
		for _, u := range users {
			got[u.Username] = u.Phone
		}
		want := map[string]string{"a": "6281200001111", "b": "", "c": "", "d": "62899999999999", "e": "", "f": ""}
		for k, w := range want {
			if got[k] != w {
				t.Errorf("putaran %d: phone %s = %q, want %q", i+1, k, got[k], w)
			}
		}
	}
}
