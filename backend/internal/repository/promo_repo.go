package repository

import (
	"cahaya-sayur-backend/internal/model"

	"gorm.io/gorm"
)

type PromoRepository interface {
	FindAll() ([]model.PromoCode, error)
	FindByCode(code string) (*model.PromoCode, error)
	FindByID(id string) (*model.PromoCode, error)
	Create(promo *model.PromoCode) error
	Update(promo *model.PromoCode) error
	Delete(id string) error
	ToggleActive(id string) error
}

type promoRepo struct {
	db *gorm.DB
}

func NewPromoRepository(db *gorm.DB) PromoRepository {
	return &promoRepo{db: db}
}

func (r *promoRepo) FindAll() ([]model.PromoCode, error) {
	var promos []model.PromoCode
	err := r.db.Order("created_at DESC").Find(&promos).Error
	return promos, err
}

func (r *promoRepo) FindByCode(code string) (*model.PromoCode, error) {
	var promo model.PromoCode
	err := r.db.Where("LOWER(code) = LOWER(?)", code).First(&promo).Error
	if err != nil {
		return nil, err
	}
	return &promo, nil
}

func (r *promoRepo) FindByID(id string) (*model.PromoCode, error) {
	var promo model.PromoCode
	err := r.db.Where("id = ?", id).First(&promo).Error
	if err != nil {
		return nil, err
	}
	return &promo, nil
}

func (r *promoRepo) Create(promo *model.PromoCode) error {
	// GORM mengganti bool false dengan default:true saat insert (Select("*") pun tidak membantu),
	// sehingga promo yang dibuat nonaktif tersimpan aktif. Tulis ulang nilainya setelah insert.
	wantActive := promo.IsActive
	if err := r.db.Create(promo).Error; err != nil {
		return err
	}
	if wantActive {
		return nil
	}
	promo.IsActive = false
	return r.db.Model(promo).UpdateColumn("is_active", false).Error
}

func (r *promoRepo) Update(promo *model.PromoCode) error {
	return r.db.Omit("created_at").Save(promo).Error
}

func (r *promoRepo) Delete(id string) error {
	return affected(r.db.Where("id = ?", id).Delete(&model.PromoCode{}))
}

func (r *promoRepo) ToggleActive(id string) error {
	var promo model.PromoCode
	if err := r.db.Where("id = ?", id).First(&promo).Error; err != nil {
		return err
	}
	return r.db.Model(&promo).Update("is_active", !promo.IsActive).Error
}
