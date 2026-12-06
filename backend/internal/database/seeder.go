package database

import (
	"encoding/json"
	"errors"
	"log"
	"os"

	"cahaya-sayur-backend/internal/config"
	"cahaya-sayur-backend/internal/model"

	"golang.org/x/crypto/bcrypt"
	"gorm.io/gorm"
)

func RunSeeder(db *gorm.DB, cfg *config.Config) {
	seedAdmin(db, cfg)
	seedCategories(db)
	seedProducts(db)
	seedPromos(db)
	seedSettings(db)
	syncSequences(db)
}

// seedAdmin menjadikan ADMIN_DEFAULT_PASSWORD sumber kebenaran password admin: akun dibuat bila belum ada,
// dan bila password di env berbeda dari yang tersimpan, hash diganti dan semua sesi lama dicabut.
// Rotasi password = ubah env lalu restart backend.
func seedAdmin(db *gorm.DB, cfg *config.Config) {
	hashedPass, err := bcrypt.GenerateFromPassword([]byte(cfg.AdminDefaultPass), bcrypt.DefaultCost)
	if err != nil {
		log.Printf("[Seeder] Gagal hash admin password: %v", err)
		return
	}

	var admin model.User
	err = db.Where("username = ?", cfg.AdminDefaultUser).First(&admin).Error
	switch {
	case errors.Is(err, gorm.ErrRecordNotFound):
		admin = model.User{
			Username: cfg.AdminDefaultUser,
			Password: string(hashedPass),
			FullName: "Admin Cahaya Sayur AR",
			Role:     "admin",
		}
		if err := db.Create(&admin).Error; err != nil {
			log.Printf("[Seeder] Gagal membuat admin default: %v", err)
		} else {
			log.Printf("[Seeder] Admin default berhasil dibuat: username='%s'", cfg.AdminDefaultUser)
		}
	case err != nil:
		log.Printf("[Seeder] Gagal membaca akun admin: %v", err)
	case admin.Role != "admin":
		log.Printf("[Seeder] Username '%s' dipakai akun non-admin; admin tidak dibuat", cfg.AdminDefaultUser)
	case bcrypt.CompareHashAndPassword([]byte(admin.Password), []byte(cfg.AdminDefaultPass)) != nil:
		err := db.Model(&admin).Updates(map[string]any{
			"password":      string(hashedPass),
			"token_version": gorm.Expr("token_version + 1"),
		}).Error
		if err != nil {
			log.Printf("[Seeder] Gagal memperbarui password admin: %v", err)
		} else {
			log.Printf("[Seeder] Password admin '%s' diperbarui sesuai env; sesi lama dicabut", cfg.AdminDefaultUser)
		}
	}
}

func seedCategories(db *gorm.DB) {
	var count int64
	db.Model(&model.Category{}).Count(&count)
	if count == 0 {
		categories := []model.Category{
			{
				ID:          "cat-sayuran",
				Name:        "Sayuran Segar",
				Slug:        "sayuran",
				Description: "Aneka sayur hijau & hidroponik berkualitas dipanen segar",
				IconName:    "Carrot",
				Gradient:    "from-emerald-500 to-green-600",
			},
			{
				ID:          "cat-bumbu",
				Name:        "Bumbu Dapur",
				Slug:        "bumbu-dapur",
				Description: "Bawang, cabai & rempah masak komplit aroma alami",
				IconName:    "Sparkles",
				Gradient:    "from-amber-500 to-orange-600",
			},
			{
				ID:          "cat-pokok",
				Name:        "Kebutuhan Pokok",
				Slug:        "kebutuhan-pokok",
				Description: "Beras, telur, minyak & kebutuhan harian terjamin higienis",
				IconName:    "ShoppingBag",
				Gradient:    "from-blue-500 to-indigo-600",
			},
			{
				ID:          "cat-paket",
				Name:        "Paket Hemat",
				Slug:        "paket-hemat",
				Description: "Paket sop, lodeh & sayur asem siap masak praktis hemat",
				IconName:    "Package",
				Gradient:    "from-rose-500 to-red-600",
			},
		}

		for _, cat := range categories {
			db.Create(&cat)
		}
		log.Println("[Seeder] Kategori produk awal berhasil di-seed!")
	}
}

func seedProducts(db *gorm.DB) {
	var count int64
	db.Model(&model.Product{}).Count(&count)
	if count == 0 {
		filePath := "seed_data/products.json"
		data, err := os.ReadFile(filePath)
		if err != nil {
			log.Printf("[Seeder] File seed produk %s tidak ditemukan: %v", filePath, err)
			return
		}

		var products []model.Product
		if err := json.Unmarshal(data, &products); err != nil {
			log.Printf("[Seeder] Gagal parse JSON seed produk: %v", err)
			return
		}

		for _, p := range products {
			// Simpan produk & relasi variannya
			if err := db.Create(&p).Error; err != nil {
				log.Printf("[Seeder] Gagal seed produk %s: %v", p.Name, err)
			}
		}
		log.Printf("[Seeder] Berhasil mengimpor %d produk ke PostgreSQL!", len(products))
	}
}

func seedPromos(db *gorm.DB) {
	var count int64
	db.Model(&model.PromoCode{}).Count(&count)
	if count == 0 {
		var bayamID uint = 1
		promos := []model.PromoCode{
			{
				ID:              "promo-segar10",
				Code:            "SEGAR10",
				DiscountType:    "percentage",
				DiscountValue:   10,
				MinSubtotal:     0,
				IsActive:        true,
				Description:     "Diskon 10% untuk seluruh produk toko",
				ApplicableScope: "all",
			},
			{
				ID:                    "promo-bayam20",
				Code:                  "BAYAM20",
				DiscountType:          "percentage",
				DiscountValue:         20,
				MinSubtotal:           0,
				IsActive:              true,
				Description:           "Diskon khusus 20% untuk produk Bayam Segar Hydroponik",
				ApplicableScope:       "product",
				ApplicableProductID:   &bayamID,
				ApplicableProductName: "Bayam Segar Hydroponik",
			},
			{
				ID:                 "promo-bumbu5k",
				Code:               "BUMBU5K",
				DiscountType:       "fixed",
				DiscountValue:      5000,
				MinSubtotal:        15000,
				IsActive:           true,
				Description:        "Potongan Rp 5.000 khusus kategori Bumbu Dapur",
				ApplicableScope:    "category",
				ApplicableCategory: "bumbu-dapur",
			},
		}

		for _, p := range promos {
			db.Create(&p)
		}
		log.Println("[Seeder] Voucher promo awal berhasil di-seed!")
	}
}

func seedSettings(db *gorm.DB) {
	var count int64
	db.Model(&model.StoreSettings{}).Count(&count)
	if count == 0 {
		settings := model.StoreSettings{
			ID:           1,
			IsClosed:     false,
			ClosedNotice: "Toko sedang libur sementara. Anda tetap dapat melihat katalog produk dan pesanan akan diproses saat toko kembali buka.",
			ReopenDate:   "",
		}
		db.Create(&settings)
		log.Println("[Seeder] Status toko berhasil di-seed!")
	}
}

// syncSequences menyamakan sequence ID Postgres dengan MAX(id). Seed yang mengisi ID eksplisit
// tidak memajukan sequence, sehingga insert berikutnya bentrok (duplicate key).
func syncSequences(db *gorm.DB) {
	for _, table := range []string{"partners", "products", "users", "order_items"} {
		query := "SELECT setval(pg_get_serial_sequence('" + table + "', 'id'), COALESCE((SELECT MAX(id) FROM " + table + "), 0) + 1, false)"
		if err := db.Exec(query).Error; err != nil {
			log.Printf("[Seeder] Lewati sinkron sequence %s: %v", table, err)
		}
	}
}
