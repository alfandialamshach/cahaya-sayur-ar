package database

import (
	"testing"

	"cahaya-sayur-backend/internal/config"
	"cahaya-sayur-backend/internal/model"
	"cahaya-sayur-backend/internal/testdb"

	"golang.org/x/crypto/bcrypt"
)

func TestSeedAdminCreatesThenRotatesPasswordFromEnv(t *testing.T) {
	db := testdb.Open(t)
	if err := Migrate(db); err != nil {
		t.Fatal(err)
	}
	cfg := &config.Config{AdminDefaultUser: "admin", AdminDefaultPass: "password-pertama-123"}
	load := func() model.User {
		var u model.User
		if err := db.Where("username = ?", "admin").First(&u).Error; err != nil {
			t.Fatal(err)
		}
		return u
	}

	seedAdmin(db, cfg)
	u := load()
	if u.Role != "admin" || bcrypt.CompareHashAndPassword([]byte(u.Password), []byte(cfg.AdminDefaultPass)) != nil {
		t.Fatalf("admin harus dibuat dengan password dari env: %+v", u)
	}

	seedAdmin(db, cfg) // env sama: tidak ada perubahan, sesi tidak dicabut
	if again := load(); again.Password != u.Password || again.TokenVersion != u.TokenVersion {
		t.Error("password/sesi tidak boleh berubah bila env sama")
	}

	cfg.AdminDefaultPass = "password-kedua-456"
	seedAdmin(db, cfg)
	rotated := load()
	if bcrypt.CompareHashAndPassword([]byte(rotated.Password), []byte("password-kedua-456")) != nil {
		t.Error("password harus mengikuti env yang baru")
	}
	if rotated.TokenVersion != u.TokenVersion+1 {
		t.Errorf("sesi lama harus dicabut saat password berganti: tv %d -> %d", u.TokenVersion, rotated.TokenVersion)
	}
}

func TestSeedAdminDoesNotTakeOverNonAdminUsername(t *testing.T) {
	db := testdb.Open(t)
	if err := Migrate(db); err != nil {
		t.Fatal(err)
	}
	hash, _ := bcrypt.GenerateFromPassword([]byte("milik-pembeli-123"), bcrypt.MinCost)
	if err := db.Create(&model.User{Username: "admin", Password: string(hash), Role: "customer"}).Error; err != nil {
		t.Fatal(err)
	}
	seedAdmin(db, &config.Config{AdminDefaultUser: "admin", AdminDefaultPass: "password-env-123456"})

	var u model.User
	db.Where("username = ?", "admin").First(&u)
	if u.Role != "customer" || bcrypt.CompareHashAndPassword([]byte(u.Password), []byte("milik-pembeli-123")) != nil {
		t.Error("akun non-admin tidak boleh diubah oleh seeder")
	}
}
