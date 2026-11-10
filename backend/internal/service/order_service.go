package service

import (
	"errors"
	"fmt"
	"math/rand"
	"time"

	"cahaya-sayur-backend/internal/model"
	"cahaya-sayur-backend/internal/repository"
)

type OrderService interface {
	CreateOrder(order *model.Order) (*model.Order, error)
	GetAllOrders(status, search string) ([]model.Order, error)
	GetOrderByID(id string) (*model.Order, error)
	UpdateOrderStatus(id string, status model.OrderStatus) error
	DeleteOrder(id string) error

	CreateHajatanOrder(hajatan *model.HajatanOrder) (*model.HajatanOrder, error)
	GetAllHajatanOrders(status, search string) ([]model.HajatanOrder, error)
	GetHajatanOrderByID(id string) (*model.HajatanOrder, error)
	UpdateHajatanOrderStatus(id string, status model.OrderStatus) error
	DeleteHajatanOrder(id string) error

	GetCustomerStats() ([]repository.CustomerStat, error)
}

type orderService struct {
	orderRepo repository.OrderRepository
	prodRepo  repository.ProductRepository
}

func NewOrderService(orderRepo repository.OrderRepository, prodRepo repository.ProductRepository) OrderService {
	return &orderService{
		orderRepo: orderRepo,
		prodRepo:  prodRepo,
	}
}

func (s *orderService) CreateOrder(order *model.Order) (*model.Order, error) {
	if order.FullName == "" || order.WhatsApp == "" || order.Address == "" {
		return nil, errors.New("nama lengkap, no WhatsApp, dan alamat wajib diisi")
	}

	if len(order.Items) == 0 {
		return nil, errors.New("keranjang belanja tidak boleh kosong")
	}

	// Generate Order ID jika belum ada
	if order.ID == "" {
		r := rand.New(rand.NewSource(time.Now().UnixNano()))
		order.ID = fmt.Sprintf("CS-AR-%06d", r.Intn(1000000))
	}

	order.Type = "checkout"
	order.Status = model.StatusPending
	order.CreatedAt = time.Now()

	// Hitung ulang subtotal dan validasi harga/jumlah item dari database
	var calculatedSubtotal float64
	for i := range order.Items {
		if order.Items[i].Quantity <= 0 {
			return nil, errors.New("jumlah item pesanan harus lebih besar dari 0")
		}
		if order.Items[i].Price < 0 {
			return nil, errors.New("harga item tidak boleh negatif")
		}

		// Keamanan: Validasi harga asli produk dari database jika ProductID tersedia
		if order.Items[i].ProductID != nil {
			prod, err := s.prodRepo.FindByID(*order.Items[i].ProductID)
			if err == nil && prod != nil {
				order.Items[i].Price = prod.Price
				if order.Items[i].VariantID != nil {
					for _, v := range prod.Variants {
						if v.ID == *order.Items[i].VariantID {
							order.Items[i].Price = v.Price
							break
						}
					}
				}
			}
		}

		order.Items[i].OrderID = order.ID
		order.Items[i].Subtotal = order.Items[i].Price * float64(order.Items[i].Quantity)
		calculatedSubtotal += order.Items[i].Subtotal
	}
	order.Subtotal = calculatedSubtotal

	// Subsidi ongkir (order >= 50.000 dapat subsidi ongkir max 10.000)
	if order.Subtotal >= 50000 {
		if order.BaseShippingFee <= 10000 {
			order.FreeShippingSubsidy = order.BaseShippingFee
		} else {
			order.FreeShippingSubsidy = 10000
		}
	} else {
		order.FreeShippingSubsidy = 0
	}

	order.NetShippingFee = order.BaseShippingFee - order.FreeShippingSubsidy
	if order.NetShippingFee < 0 {
		order.NetShippingFee = 0
	}

	order.GrandTotal = order.Subtotal + order.NetShippingFee - order.PromoDiscount
	if order.GrandTotal < 0 {
		order.GrandTotal = 0
	}

	if err := s.orderRepo.CreateOrder(order); err != nil {
		return nil, fmt.Errorf("gagal menyimpan pesanan: %w", err)
	}

	return order, nil
}

func (s *orderService) GetAllOrders(status, search string) ([]model.Order, error) {
	return s.orderRepo.FindAllOrders(status, search)
}

func (s *orderService) GetOrderByID(id string) (*model.Order, error) {
	return s.orderRepo.FindOrderByID(id)
}

func (s *orderService) UpdateOrderStatus(id string, status model.OrderStatus) error {
	return s.orderRepo.UpdateOrderStatus(id, status)
}

func (s *orderService) DeleteOrder(id string) error {
	return s.orderRepo.DeleteOrder(id)
}

func (s *orderService) CreateHajatanOrder(hajatan *model.HajatanOrder) (*model.HajatanOrder, error) {
	if hajatan.FullName == "" || hajatan.WhatsApp == "" || hajatan.Address == "" || hajatan.RequestDetails == "" {
		return nil, errors.New("nama, no WhatsApp, alamat, dan rincian pesanan hajatan wajib diisi")
	}

	if hajatan.ID == "" {
		r := rand.New(rand.NewSource(time.Now().UnixNano()))
		hajatan.ID = fmt.Sprintf("HAJATAN-%06d", r.Intn(1000000))
	}

	hajatan.Type = "hajatan"
	hajatan.Status = model.StatusPending
	hajatan.CreatedAt = time.Now()

	if err := s.orderRepo.CreateHajatanOrder(hajatan); err != nil {
		return nil, fmt.Errorf("gagal menyimpan pesanan hajatan: %w", err)
	}

	return hajatan, nil
}

func (s *orderService) GetAllHajatanOrders(status, search string) ([]model.HajatanOrder, error) {
	return s.orderRepo.FindAllHajatanOrders(status, search)
}

func (s *orderService) GetHajatanOrderByID(id string) (*model.HajatanOrder, error) {
	return s.orderRepo.FindHajatanOrderByID(id)
}

func (s *orderService) UpdateHajatanOrderStatus(id string, status model.OrderStatus) error {
	return s.orderRepo.UpdateHajatanOrderStatus(id, status)
}

func (s *orderService) DeleteHajatanOrder(id string) error {
	return s.orderRepo.DeleteHajatanOrder(id)
}

func (s *orderService) GetCustomerStats() ([]repository.CustomerStat, error) {
	return s.orderRepo.GetCustomerStats()
}

