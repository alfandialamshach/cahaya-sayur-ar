package service

import (
	"errors"
	"fmt"
	"math"
	"strings"

	"cahaya-sayur-backend/internal/model"
	"cahaya-sayur-backend/internal/repository"
)

type PromoService interface {
	GetAllPromos() ([]model.PromoCode, error)
	GetPromoByCode(code string) (*model.PromoCode, error)
	ValidatePromo(req model.PromoValidateRequest) (*model.PromoValidateResponse, error)
	CreatePromo(promo *model.PromoCode) error
	UpdatePromo(promo *model.PromoCode) error
	DeletePromo(id string) error
	ToggleActive(id string) error
}

type promoService struct {
	repo repository.PromoRepository
}

func NewPromoService(repo repository.PromoRepository) PromoService {
	return &promoService{repo: repo}
}

func (s *promoService) GetAllPromos() ([]model.PromoCode, error) {
	return s.repo.FindAll()
}

func (s *promoService) GetPromoByCode(code string) (*model.PromoCode, error) {
	return s.repo.FindByCode(code)
}

func (s *promoService) ValidatePromo(req model.PromoValidateRequest) (*model.PromoValidateResponse, error) {
	code := strings.TrimSpace(req.Code)
	if code == "" {
		return &model.PromoValidateResponse{
			IsValid: false,
			Message: "Kode voucher tidak boleh kosong",
		}, nil
	}

	promo, err := s.repo.FindByCode(code)
	if err != nil {
		return &model.PromoValidateResponse{
			IsValid: false,
			Message: "Kode promo tidak ditemukan",
		}, nil
	}

	if !promo.IsActive {
		return &model.PromoValidateResponse{
			IsValid: false,
			Message: "Voucher promo ini sudah tidak aktif",
		}, nil
	}

	if req.Subtotal < promo.MinSubtotal {
		return &model.PromoValidateResponse{
			IsValid: false,
			Message: fmt.Sprintf("Minimal belanja untuk voucher ini adalah Rp %s", formatRupiah(promo.MinSubtotal)),
		}, nil
	}

	var eligibleAmount float64

	switch promo.ApplicableScope {
	case "category":
		for _, item := range req.Items {
			if strings.EqualFold(item.Category, promo.ApplicableCategory) {
				eligibleAmount += item.Price * float64(item.Quantity)
			}
		}
		if eligibleAmount == 0 {
			return &model.PromoValidateResponse{
				IsValid: false,
				Message: fmt.Sprintf("Voucher ini hanya berlaku untuk kategori '%s'", promo.ApplicableCategory),
			}, nil
		}
	case "product":
		for _, item := range req.Items {
			if promo.ApplicableProductID != nil && item.ProductID == *promo.ApplicableProductID {
				eligibleAmount += item.Price * float64(item.Quantity)
			}
		}
		if eligibleAmount == 0 {
			return &model.PromoValidateResponse{
				IsValid: false,
				Message: fmt.Sprintf("Voucher ini hanya berlaku untuk produk '%s'", promo.ApplicableProductName),
			}, nil
		}
	default: // "all"
		eligibleAmount = req.Subtotal
	}

	var discountAmount float64
	if promo.DiscountType == "percentage" {
		discountAmount = math.Floor((eligibleAmount * promo.DiscountValue) / 100) // rupiah bulat, tanpa pecahan
	} else { // "fixed"
		discountAmount = promo.DiscountValue
		if discountAmount > eligibleAmount {
			discountAmount = eligibleAmount
		}
	}

	return &model.PromoValidateResponse{
		IsValid:        true,
		Message:        "Voucher promo berhasil digunakan!",
		DiscountAmount: discountAmount,
		Promo:          promo,
	}, nil
}

func (s *promoService) CreatePromo(promo *model.PromoCode) error {
	if promo.Code == "" {
		return errors.New("kode voucher tidak boleh kosong")
	}
	if promo.DiscountType == "percentage" && (promo.DiscountValue <= 0 || promo.DiscountValue > 100) {
		return errors.New("diskon persentase harus antara 1% sampai 100%")
	}
	if promo.DiscountType == "fixed" && promo.DiscountValue <= 0 {
		return errors.New("nilai potongan tetap harus lebih besar dari Rp 0")
	}

	promo.Code = strings.ToUpper(strings.TrimSpace(promo.Code))

	if promo.ID == "" {
		promo.ID = fmt.Sprintf("promo-%s", strings.ToLower(promo.Code))
	}

	existing, _ := s.repo.FindByCode(promo.Code)
	if existing != nil {
		return errors.New("kode voucher sudah terdaftar")
	}

	return s.repo.Create(promo)
}

func (s *promoService) UpdatePromo(promo *model.PromoCode) error {
	if promo.DiscountType == "percentage" && (promo.DiscountValue <= 0 || promo.DiscountValue > 100) {
		return errors.New("diskon persentase harus antara 1% sampai 100%")
	}
	if promo.DiscountType == "fixed" && promo.DiscountValue <= 0 {
		return errors.New("nilai potongan tetap harus lebih besar dari Rp 0")
	}

	promo.Code = strings.ToUpper(strings.TrimSpace(promo.Code))
	// Save() akan membuat baris baru bila ID tidak ada, jadi pastikan promonya memang ada.
	if _, err := s.repo.FindByID(promo.ID); err != nil {
		return err
	}
	return s.repo.Update(promo)
}

func (s *promoService) DeletePromo(id string) error {
	return s.repo.Delete(id)
}

func (s *promoService) ToggleActive(id string) error {
	return s.repo.ToggleActive(id)
}

func formatRupiah(amount float64) string {
	return fmt.Sprintf("%.0f", amount)
}
