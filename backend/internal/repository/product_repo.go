package repository

import (
	"cahaya-sayur-backend/internal/model"

	"gorm.io/gorm"
)

type ProductRepository interface {
	FindAll(search string, category string, sort string) ([]model.Product, error)
	FindBySlug(slug string) (*model.Product, error)
	FindByID(id uint) (*model.Product, error)
	// FindByIDs mengambil banyak produk (beserta varian) sekaligus, dikunci menurut ID; ID yang tidak ada dilewati.
	FindByIDs(ids []uint) (map[uint]*model.Product, error)
	Create(product *model.Product) error
	Update(product *model.Product) error
	Delete(id uint) error
	Count() (int64, error)
}

type productRepo struct {
	db *gorm.DB
}

func NewProductRepository(db *gorm.DB) ProductRepository {
	return &productRepo{db: db}
}

func (r *productRepo) FindAll(search string, category string, sort string) ([]model.Product, error) {
	var products []model.Product
	query := r.db.Preload("Variants")

	if search != "" {
		searchPattern := likePattern(search)
		query = query.Where("name ILIKE ? OR description ILIKE ?", searchPattern, searchPattern)
	}

	if category != "" && category != "semua" {
		query = query.Where("category = ?", category)
	}

	switch sort {
	case "harga-terendah":
		query = query.Order("price ASC")
	case "harga-tertinggi":
		query = query.Order("price DESC")
	case "terbaru":
		query = query.Order("created_at DESC")
	default: // "rekomendasi"
		query = query.Order("featured DESC, id ASC")
	}

	err := query.Find(&products).Error
	return products, err
}

func (r *productRepo) FindBySlug(slug string) (*model.Product, error) {
	var product model.Product
	err := r.db.Preload("Variants").Where("slug = ?", slug).First(&product).Error
	if err != nil {
		return nil, err
	}
	return &product, nil
}

func (r *productRepo) FindByID(id uint) (*model.Product, error) {
	var product model.Product
	err := r.db.Preload("Variants").Where("id = ?", id).First(&product).Error
	if err != nil {
		return nil, err
	}
	return &product, nil
}

func (r *productRepo) FindByIDs(ids []uint) (map[uint]*model.Product, error) {
	var products []model.Product
	if err := r.db.Preload("Variants").Where("id IN ?", ids).Find(&products).Error; err != nil {
		return nil, err
	}
	out := make(map[uint]*model.Product, len(products))
	for i := range products {
		out[products[i].ID] = &products[i]
	}
	return out, nil
}

func (r *productRepo) Create(product *model.Product) error {
	return r.db.Create(product).Error
}

func (r *productRepo) Update(product *model.Product) error {
	return r.db.Session(&gorm.Session{FullSaveAssociations: true}).Save(product).Error
}

func (r *productRepo) Delete(id uint) error {
	return affected(r.db.Delete(&model.Product{}, id))
}

func (r *productRepo) Count() (int64, error) {
	var count int64
	err := r.db.Model(&model.Product{}).Count(&count).Error
	return count, err
}
