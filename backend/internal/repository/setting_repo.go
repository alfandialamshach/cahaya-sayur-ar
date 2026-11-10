package repository

import (
	"cahaya-sayur-backend/internal/model"

	"gorm.io/gorm"
)

type SettingRepository interface {
	Get() (*model.StoreSettings, error)
	Update(settings *model.StoreSettings) error
}

type settingRepo struct {
	db *gorm.DB
}

func NewSettingRepository(db *gorm.DB) SettingRepository {
	return &settingRepo{db: db}
}

func (r *settingRepo) Get() (*model.StoreSettings, error) {
	var settings model.StoreSettings
	err := r.db.First(&settings, 1).Error
	if err != nil {
		return nil, err
	}
	return &settings, nil
}

func (r *settingRepo) Update(settings *model.StoreSettings) error {
	settings.ID = 1
	return r.db.Save(settings).Error
}

