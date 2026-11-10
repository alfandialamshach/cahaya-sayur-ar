package database

import (
	"fmt"
	"log"

	"cahaya-sayur-backend/internal/config"
	"cahaya-sayur-backend/internal/model"

	"gorm.io/driver/postgres"
	"gorm.io/gorm"
	"gorm.io/gorm/logger"
)

func InitDB(cfg *config.Config) (*gorm.DB, error) {
	dsn := fmt.Sprintf(
		"host=%s user=%s password=%s dbname=%s port=%s sslmode=%s TimeZone=Asia/Jakarta",
		cfg.DBHost, cfg.DBUser, cfg.DBPassword, cfg.DBName, cfg.DBPort, cfg.DBSSLMode,
	)

	db, err := gorm.Open(postgres.Open(dsn), &gorm.Config{
		Logger: logger.Default.LogMode(logger.Info),
	})
	if err != nil {
		return nil, fmt.Errorf("gagal terhubung ke PostgreSQL: %w", err)
	}

	log.Println("[PostgreSQL] Koneksi database berhasil!")

	// Jalankan AutoMigrate untuk seluruh skema tabel
	err = db.AutoMigrate(
		&model.User{},
		&model.Category{},
		&model.Product{},
		&model.ProductVariant{},
		&model.Order{},
		&model.OrderItem{},
		&model.HajatanOrder{},
		&model.PromoCode{},
		&model.Partner{},
		&model.StoreSettings{},
	)
	if err != nil {
		return nil, fmt.Errorf("gagal migrasi skema tabel: %w", err)
	}

	log.Println("[PostgreSQL] AutoMigrate skema tabel selesai!")

	// Jalankan initial seeder
	RunSeeder(db, cfg)

	return db, nil
}

