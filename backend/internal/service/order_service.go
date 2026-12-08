package service

import (
	"crypto/rand"
	"encoding/base32"
	"errors"
	"fmt"
	"log"
	"strings"
	"time"

	"cahaya-sayur-backend/internal/model"
	"cahaya-sayur-backend/internal/phone"
	"cahaya-sayur-backend/internal/repository"
)

type OrderService interface {
	CreateOrder(req model.CreateOrderRequest) (*model.Order, error)
	GetAllOrders(status, search string) ([]model.Order, error)
	TrackOrder(id, whatsapp string) (*model.Order, error)
	UpdateOrderStatus(id string, status model.OrderStatus) error
	DeleteOrder(id string) error

	CreateHajatanOrder(hajatan *model.HajatanOrder) (*model.HajatanOrder, error)
	GetAllHajatanOrders(status, search string) ([]model.HajatanOrder, error)
	TrackHajatanOrder(id, whatsapp string) (*model.HajatanOrder, error)
	UpdateHajatanOrderStatus(id string, status model.OrderStatus) error
	DeleteHajatanOrder(id string) error

	// GetMyOrders: riwayat pesanan (checkout dan hajatan) milik satu akun.
	GetMyOrders(userID uint) ([]model.Order, []model.HajatanOrder, error)

	// OrdersStamp: cap perubahan pesanan untuk polling ringan panel admin.
	OrdersStamp() (repository.OrdersStamp, error)
}

type orderService struct {
	orderRepo repository.OrderRepository
	prodRepo  repository.ProductRepository
	promo     PromoService
	notifier  *StatusNotifier              // nil = pembeli tidak dikabari lewat WA
	settings  repository.SettingRepository // nil = pesanan tidak diberi tanggal antar
}

func NewOrderService(orderRepo repository.OrderRepository, prodRepo repository.ProductRepository, promo PromoService, notifier *StatusNotifier, settings repository.SettingRepository) OrderService {
	return &orderService{orderRepo: orderRepo, prodRepo: prodRepo, promo: promo, notifier: notifier, settings: settings}
}

// newOrderID membuat ID acak (50 bit). shortcut: tabrakan dianggap mustahil, bila terjadi
// insert gagal (PK) dan pembeli diminta mengulang; upgrade ke retry bila volume besar.
func newOrderID(prefix string) (string, error) {
	b := make([]byte, 6)
	if _, err := rand.Read(b); err != nil {
		return "", err
	}
	return prefix + base32.StdEncoding.WithPadding(base32.NoPadding).EncodeToString(b)[:10], nil
}

// CreateOrder menghitung ulang SEMUA nilai dari database: harga, ongkir, promo, total, stok.
func (s *orderService) CreateOrder(req model.CreateOrderRequest) (*model.Order, error) {
	zone, ok := shippingZones[req.ShippingZoneID]
	if !ok {
		return nil, invalid("wilayah pengiriman tidak valid")
	}

	id, err := newOrderID("CS-AR-")
	if err != nil {
		return nil, errors.New("gagal membuat nomor pesanan")
	}

	order := &model.Order{
		ID:               id,
		Type:             "checkout",
		Status:           model.StatusPending,
		FullName:         strings.TrimSpace(req.FullName),
		WhatsApp:         strings.TrimSpace(req.WhatsApp),
		Address:          strings.TrimSpace(req.Address),
		SubDistrict:      req.SubDistrict,
		City:             req.City,
		DeliveryTime:     req.DeliveryTime,
		PaymentMethod:    req.PaymentMethod,
		ShippingZoneName: zone.Name,
		Notes:            req.Notes,
		UserID:           req.UserID,
		CreatedAt:        time.Now(),
	}
	if s.settings != nil && req.DeliverySlot != "" {
		// Gagal membaca pengaturan tidak boleh menggagalkan pesanan; tanggalnya saja yang kosong.
		if st, err := s.settings.Get(); err != nil {
			log.Printf("[order] pengaturan toko tidak terbaca, tanggal antar dikosongkan: %v", err)
		} else if !st.IsClosed {
			order.DeliveryDate = nextDeliveryDate(order.CreatedAt, st.DeliveryCutoffs[req.DeliverySlot])
		}
	}
	if len(phone.Normalize(order.WhatsApp)) < 9 {
		return nil, invalid("nomor WhatsApp tidak valid")
	}

	var (
		subtotal   float64
		deductions []repository.StockDeduction
		promoItems []model.PromoItemRequest
	)
	ids := make([]uint, 0, len(req.Items))
	for _, it := range req.Items {
		ids = append(ids, it.ProductID)
	}
	products, err := s.prodRepo.FindByIDs(ids)
	if err != nil {
		return nil, fmt.Errorf("gagal membaca produk: %w", err)
	}
	for _, it := range req.Items {
		prod := products[it.ProductID]
		if prod == nil {
			return nil, invalid("produk tidak ditemukan atau sudah tidak dijual")
		}

		price, name, unit := prod.Price, prod.Name, prod.Unit
		if it.VariantID != nil {
			var variant *model.ProductVariant
			for i := range prod.Variants {
				if prod.Variants[i].ID == *it.VariantID {
					variant = &prod.Variants[i]
					break
				}
			}
			if variant == nil {
				return nil, invalid("varian %s tidak ditemukan", prod.Name)
			}
			price, name, unit = variant.Price, fmt.Sprintf("%s (%s)", prod.Name, variant.Name), variant.Unit
			if unit == "" {
				unit = variant.Name
			}
		}
		if note := strings.TrimSpace(it.Note); note != "" {
			name += " [Catatan: " + note + "]"
		}

		line := price * float64(it.Quantity)
		subtotal += line
		pid := prod.ID
		order.Items = append(order.Items, model.OrderItem{
			OrderID:     order.ID,
			ProductID:   &pid,
			VariantID:   it.VariantID,
			ProductName: name,
			Unit:        unit,
			Price:       price,
			Quantity:    it.Quantity,
			Subtotal:    line,
		})
		deductions = append(deductions, repository.StockDeduction{
			ProductID: prod.ID, VariantID: it.VariantID, Quantity: it.Quantity, Name: prod.Name,
		})
		promoItems = append(promoItems, model.PromoItemRequest{
			ProductID: prod.ID, Category: prod.Category, Price: price, Quantity: it.Quantity,
		})
	}
	order.Subtotal = subtotal

	if code := strings.TrimSpace(req.PromoCode); code != "" {
		res, err := s.promo.ValidatePromo(model.PromoValidateRequest{Code: code, Subtotal: subtotal, Items: promoItems})
		if err != nil {
			return nil, errors.New("gagal memeriksa voucher")
		}
		if !res.IsValid {
			return nil, invalid("%s", res.Message)
		}
		order.PromoCode = res.Promo.Code
		order.PromoDiscount = res.DiscountAmount
	}

	order.BaseShippingFee, order.FreeShippingSubsidy, order.NetShippingFee = shippingFor(subtotal, zone.BaseFee)
	order.GrandTotal = subtotal + order.NetShippingFee - order.PromoDiscount
	if order.GrandTotal < 0 {
		order.GrandTotal = 0
	}

	if err := s.orderRepo.CreateOrderWithStock(order, deductions); err != nil {
		var stockErr *repository.InsufficientStockError
		if errors.As(err, &stockErr) {
			return nil, invalid("%s", stockErr.Error())
		}
		return nil, fmt.Errorf("gagal menyimpan pesanan: %w", err)
	}
	return order, nil
}

func (s *orderService) GetAllOrders(status, search string) ([]model.Order, error) {
	return s.orderRepo.FindAllOrders(status, search)
}

// TrackOrder hanya mengembalikan pesanan bila nomor WhatsApp cocok dengan pemesan.
func (s *orderService) TrackOrder(id, whatsapp string) (*model.Order, error) {
	order, err := s.orderRepo.FindOrderByID(id)
	if err != nil || order == nil || !samePhone(order.WhatsApp, whatsapp) {
		return nil, errors.New("pesanan tidak ditemukan")
	}
	return order, nil
}

func samePhone(a, b string) bool {
	na, nb := phone.Normalize(a), phone.Normalize(b)
	return na != "" && na == nb
}

func (s *orderService) UpdateOrderStatus(id string, status model.OrderStatus) error {
	if err := s.orderRepo.UpdateOrderStatus(id, status); err != nil {
		return err
	}
	if s.notifier != nil {
		if o, err := s.orderRepo.FindOrderByID(id); err == nil && o != nil {
			slot := o.DeliveryTime
			if d, err := time.Parse("2006-01-02", o.DeliveryDate); err == nil {
				slot = d.Format("02/01/2006") + ", " + slot
			}
			s.notifier.notify(o.WhatsApp, o.FullName, o.ID, status, slot)
		}
	}
	return nil
}

func (s *orderService) DeleteOrder(id string) error {
	return s.orderRepo.DeleteOrder(id)
}

func (s *orderService) CreateHajatanOrder(hajatan *model.HajatanOrder) (*model.HajatanOrder, error) {
	if hajatan.FullName == "" || hajatan.WhatsApp == "" || hajatan.Address == "" || hajatan.RequestDetails == "" {
		return nil, invalid("nama, no WhatsApp, alamat, dan rincian pesanan hajatan wajib diisi")
	}

	id, err := newOrderID("HAJATAN-")
	if err != nil {
		return nil, errors.New("gagal membuat nomor pesanan")
	}
	hajatan.ID = id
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

func (s *orderService) TrackHajatanOrder(id, whatsapp string) (*model.HajatanOrder, error) {
	order, err := s.orderRepo.FindHajatanOrderByID(id)
	if err != nil || order == nil || !samePhone(order.WhatsApp, whatsapp) {
		return nil, errors.New("pesanan tidak ditemukan")
	}
	return order, nil
}

func (s *orderService) UpdateHajatanOrderStatus(id string, status model.OrderStatus) error {
	if err := s.orderRepo.UpdateHajatanOrderStatus(id, status); err != nil {
		return err
	}
	if s.notifier != nil {
		if o, err := s.orderRepo.FindHajatanOrderByID(id); err == nil && o != nil {
			s.notifier.notify(o.WhatsApp, o.FullName, o.ID, status, "")
		}
	}
	return nil
}

func (s *orderService) DeleteHajatanOrder(id string) error {
	return s.orderRepo.DeleteHajatanOrder(id)
}

func (s *orderService) GetMyOrders(userID uint) ([]model.Order, []model.HajatanOrder, error) {
	orders, err := s.orderRepo.FindOrdersByUser(userID)
	if err != nil {
		return nil, nil, err
	}
	hajatan, err := s.orderRepo.FindHajatanOrdersByUser(userID)
	if err != nil {
		return nil, nil, err
	}
	return orders, hajatan, nil
}

func (s *orderService) OrdersStamp() (repository.OrdersStamp, error) {
	return s.orderRepo.OrdersStamp()
}
