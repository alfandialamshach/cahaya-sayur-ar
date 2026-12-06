package service

import (
	"fmt"
	"net/url"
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
	repo       repository.ProductRepository
	categories repository.CategoryRepository
	alerts     *StockAlertService // nil = tanpa kabar stok kembali
}

func NewProductService(repo repository.ProductRepository, categories repository.CategoryRepository, alerts *StockAlertService) ProductService {
	return &productService{repo: repo, categories: categories, alerts: alerts}
}

// validate memeriksa field yang tidak boleh dipercaya dari klien dan mengisi nama kategori dari DB.
func (s *productService) validate(p *model.Product) error {
	if strings.TrimSpace(p.Name) == "" {
		return invalid("nama produk wajib diisi")
	}
	if p.Price <= 0 {
		return invalid("harga produk harus lebih besar dari Rp 0")
	}
	if p.Stock < 0 {
		return invalid("stok produk tidak boleh negatif")
	}
	if !validImageURL(p.Image) {
		return invalid("URL gambar harus diawali http:// atau https:// (atau path / di situs ini)")
	}
	cats, err := s.categories.FindAll()
	if err != nil {
		return fmt.Errorf("gagal memeriksa kategori: %w", err)
	}
	for _, c := range cats {
		if c.Slug == p.Category {
			p.CategoryName = c.Name
			return nil
		}
	}
	return invalid("kategori tidak dikenal")
}

// validImageURL: kosong boleh; selain itu hanya http(s) atau path lokal (menolak javascript:, data:, dst).
func validImageURL(raw string) bool {
	if raw == "" {
		return true
	}
	if strings.HasPrefix(raw, "/") && !strings.HasPrefix(raw, "//") {
		return true
	}
	u, err := url.Parse(raw)
	return err == nil && (u.Scheme == "http" || u.Scheme == "https") && u.Host != ""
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
	if err := s.validate(product); err != nil {
		return err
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
		return err
	}
	if err := s.validate(product); err != nil {
		return err
	}

	if product.Slug == "" {
		product.Slug = existing.Slug
	}

	if err := s.repo.Update(product); err != nil {
		return err
	}
	s.alerts.ProductSaved(existing, product)
	return nil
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
