package service

import (
	"time"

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
	settings, err := s.repo.Get()
	if err != nil || settings.IsClosed {
		return settings, err // toko libur: tidak menjanjikan tanggal antar
	}
	settings.NextDeliveryDates = map[string]string{}
	for slot, cutoff := range settings.DeliveryCutoffs {
		if date := nextDeliveryDate(time.Now(), cutoff); date != "" {
			settings.NextDeliveryDates[slot] = date
		}
	}
	return settings, nil
}

func (s *settingService) UpdateStoreSettings(req model.UpdateStoreSettingsRequest) (*model.StoreSettings, error) {
	if req.DeliveryCutoffs != nil {
		if err := validateCutoffs(*req.DeliveryCutoffs); err != nil {
			return nil, err
		}
	}
	settings, err := s.repo.Get()
	if err != nil {
		settings = &model.StoreSettings{ID: 1}
	}
	if req.DeliveryCutoffs != nil {
		settings.DeliveryCutoffs = *req.DeliveryCutoffs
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
