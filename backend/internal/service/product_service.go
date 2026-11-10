package service

import (
	"errors"
	"fmt"
	"regexp"
	"strings"

	"cahaya-sayur-backend/internal/model"
	"cahaya-sayur-backend/internal/repository"
)

type ProductService interface {
	GetAllProducts(search, category, sort string) ([]model.Product, error)
	GetProductBySlug(slug string) (*model.Product, error)
	GetProductByID(id uint) (*model.Product, error)
	CreateProduct(product *model.Product) error
	UpdateProduct(product *model.Product) error
	DeleteProduct(id uint) error
}

type productService struct {
	repo repository.ProductRepository
}

func NewProductService(repo repository.ProductRepository) ProductService {
	return &productService{repo: repo}
}

func (s *productService) GetAllProducts(search, category, sort string) ([]model.Product, error) {
	return s.repo.FindAll(search, category, sort)
}

func (s *productService) GetProductBySlug(slug string) (*model.Product, error) {
	return s.repo.FindBySlug(slug)
}

func (s *productService) GetProductByID(id uint) (*model.Product, error) {
	return s.repo.FindByID(id)
}

func (s *productService) CreateProduct(product *model.Product) error {
	if product.Name == "" {
		return errors.New("nama produk wajib diisi")
	}
	if product.Price <= 0 {
		return errors.New("harga produk harus lebih besar dari Rp 0")
	}
	if product.Stock < 0 {
		return errors.New("stok produk tidak boleh negatif")
	}

	if product.Slug == "" {
		product.Slug = generateSlug(product.Name)
	}

	// Cek apakah slug sudah ada
	existing, _ := s.repo.FindBySlug(product.Slug)
	if existing != nil {
		product.Slug = fmt.Sprintf("%s-%d", product.Slug, product.ID)
	}

	return s.repo.Create(product)
}

func (s *productService) UpdateProduct(product *model.Product) error {
	existing, err := s.repo.FindByID(product.ID)
	if err != nil {
		return errors.New("produk tidak ditemukan")
	}

	if product.Price <= 0 {
		return errors.New("harga produk harus lebih besar dari Rp 0")
	}
	if product.Stock < 0 {
		return errors.New("stok produk tidak boleh negatif")
	}

	if product.Slug == "" {
		product.Slug = existing.Slug
	}

	return s.repo.Update(product)
}

func (s *productService) DeleteProduct(id uint) error {
	return s.repo.Delete(id)
}

func generateSlug(name string) string {
	slug := strings.ToLower(name)
	reg := regexp.MustCompile("[^a-z0-9]+")
	slug = reg.ReplaceAllString(slug, "-")
	return strings.Trim(slug, "-")
}

