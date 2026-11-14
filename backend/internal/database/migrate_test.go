package database

import (
	"testing"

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
