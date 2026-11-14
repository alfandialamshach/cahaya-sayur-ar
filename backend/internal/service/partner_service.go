package service

import (
	"errors"

	"cahaya-sayur-backend/internal/model"
	"cahaya-sayur-backend/internal/repository"
)

type PartnerService interface {
	GetAllPartners() ([]model.Partner, error)
	CreatePartner(partner *model.Partner) error
	UpdatePartner(partner *model.Partner) error
	DeletePartner(id uint) error
}

type partnerService struct {
	repo repository.PartnerRepository
}

func NewPartnerService(repo repository.PartnerRepository) PartnerService {
	return &partnerService{repo: repo}
}

func (s *partnerService) GetAllPartners() ([]model.Partner, error) {
	return s.repo.FindAll()
}

func (s *partnerService) CreatePartner(partner *model.Partner) error {
	if partner.Name == "" {
		return errors.New("nama mitra wajib diisi")
	}
	if !validImageURL(partner.LogoURL) {
		return errors.New("URL logo harus diawali http:// atau https://")
	}
	return s.repo.Create(partner)
}

func (s *partnerService) UpdatePartner(partner *model.Partner) error {
	if partner.Name == "" {
		return errors.New("nama mitra wajib diisi")
	}
	if !validImageURL(partner.LogoURL) {
		return errors.New("URL logo harus diawali http:// atau https://")
	}
	// Save() akan membuat baris baru bila ID tidak ada, jadi pastikan mitranya memang ada.
	if _, err := s.repo.FindByID(partner.ID); err != nil {
		return err
	}
	return s.repo.Update(partner)
}

func (s *partnerService) DeletePartner(id uint) error {
	return s.repo.Delete(id)
}
