package repository

import (
	"cahaya-sayur-backend/internal/model"

	"gorm.io/gorm"
)

type CategoryRepository interface {
	FindAll() ([]model.Category, error)
}

type categoryRepo struct {
	db *gorm.DB
}

func NewCategoryRepository(db *gorm.DB) CategoryRepository {
	return &categoryRepo{db: db}
}

// FindAll mengembalikan kategori beserta jumlah produk aktual (dihitung, bukan kolom statis).
func (r *categoryRepo) FindAll() ([]model.Category, error) {
	var categories []model.Category
	err := r.db.Model(&model.Category{}).
		Select("categories.*, (SELECT COUNT(*) FROM products WHERE products.category = categories.slug) AS item_count").
		Order("categories.created_at ASC, categories.id ASC").
		Find(&categories).Error
	return categories, err
}
