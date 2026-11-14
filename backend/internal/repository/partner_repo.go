package repository

import (
	"cahaya-sayur-backend/internal/model"

	"gorm.io/gorm"
)

type PartnerRepository interface {
	FindAll() ([]model.Partner, error)
	FindByID(id uint) (*model.Partner, error)
	Create(partner *model.Partner) error
	Update(partner *model.Partner) error
	Delete(id uint) error
}

type partnerRepo struct {
	db *gorm.DB
}

func NewPartnerRepository(db *gorm.DB) PartnerRepository {
	return &partnerRepo{db: db}
}

func (r *partnerRepo) FindAll() ([]model.Partner, error) {
	var partners []model.Partner
	err := r.db.Order("id ASC").Find(&partners).Error
	return partners, err
}

func (r *partnerRepo) FindByID(id uint) (*model.Partner, error) {
	var partner model.Partner
	err := r.db.Where("id = ?", id).First(&partner).Error
	if err != nil {
		return nil, err
	}
	return &partner, nil
}

func (r *partnerRepo) Create(partner *model.Partner) error {
	return r.db.Create(partner).Error
}

func (r *partnerRepo) Update(partner *model.Partner) error {
	return r.db.Omit("created_at").Save(partner).Error
}

func (r *partnerRepo) Delete(id uint) error {
	return affected(r.db.Delete(&model.Partner{}, id))
}
