package service

import (
	"cahaya-sayur-backend/internal/model"
	"cahaya-sayur-backend/internal/repository"
)

type SettingService interface {
	GetStoreSettings() (*model.StoreSettings, error)
	UpdateStoreSettings(req model.UpdateStoreSettingsRequest) (*model.StoreSettings, error)
}

type settingService struct {
	repo repository.SettingRepository
}

func NewSettingService(repo repository.SettingRepository) SettingService {
	return &settingService{repo: repo}
}

func (s *settingService) GetStoreSettings() (*model.StoreSettings, error) {
	return s.repo.Get()
}

func (s *settingService) UpdateStoreSettings(req model.UpdateStoreSettingsRequest) (*model.StoreSettings, error) {
	settings, err := s.repo.Get()
	if err != nil {
		settings = &model.StoreSettings{ID: 1}
	}

	if req.IsClosed != nil {
		settings.IsClosed = *req.IsClosed
	}
	if req.ClosedNotice != "" {
		settings.ClosedNotice = req.ClosedNotice
	}
	if req.ReopenDate != "" {
		settings.ReopenDate = req.ReopenDate
	}

	if err := s.repo.Update(settings); err != nil {
		return nil, err
	}

	return settings, nil
}

