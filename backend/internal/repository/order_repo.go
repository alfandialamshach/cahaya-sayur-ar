package repository

import (
	"cahaya-sayur-backend/internal/model"

	"gorm.io/gorm"
)

type CustomerStat struct {
	FullName    string  `json:"fullName"`
	WhatsApp    string  `json:"whatsapp"`
	Address     string  `json:"address"`
	TotalOrders int     `json:"totalOrders"`
	TotalSpent  float64 `json:"totalSpent"`
	LastOrderAt string  `json:"lastOrderAt"`
}

type OrderRepository interface {
	CreateOrderWithStock(order *model.Order, deductions []StockDeduction) error
	FindAllOrders(status string, search string) ([]model.Order, error)
	FindOrderByID(id string) (*model.Order, error)
	UpdateOrderStatus(id string, status model.OrderStatus) error
	DeleteOrder(id string) error

	CreateHajatanOrder(hajatan *model.HajatanOrder) error
	FindAllHajatanOrders(status string, search string) ([]model.HajatanOrder, error)
	FindHajatanOrderByID(id string) (*model.HajatanOrder, error)
	UpdateHajatanOrderStatus(id string, status model.OrderStatus) error
	DeleteHajatanOrder(id string) error

	GetCustomerStats() ([]CustomerStat, error)
	CountOrders() (int64, error)
}

type orderRepo struct {
	db *gorm.DB
}

func NewOrderRepository(db *gorm.DB) OrderRepository {
	return &orderRepo{db: db}
}

func (r *orderRepo) FindAllOrders(status string, search string) ([]model.Order, error) {
	var orders []model.Order
	query := r.db.Preload("Items").Order("created_at DESC")

	if status != "" && status != "ALL" {
		query = query.Where("status = ?", status)
	}

	if search != "" {
		pattern := "%" + search + "%"
		query = query.Where("id ILIKE ? OR full_name ILIKE ? OR whats_app ILIKE ?", pattern, pattern, pattern)
	}

	err := query.Find(&orders).Error
	return orders, err
}

func (r *orderRepo) FindOrderByID(id string) (*model.Order, error) {
	var order model.Order
	err := r.db.Preload("Items").Where("id = ?", id).First(&order).Error
	if err != nil {
		return nil, err
	}
	return &order, nil
}

func (r *orderRepo) UpdateOrderStatus(id string, status model.OrderStatus) error {
	return r.db.Model(&model.Order{}).Where("id = ?", id).Update("status", status).Error
}

func (r *orderRepo) DeleteOrder(id string) error {
	return r.db.Where("id = ?", id).Delete(&model.Order{}).Error
}

func (r *orderRepo) CreateHajatanOrder(hajatan *model.HajatanOrder) error {
	return r.db.Create(hajatan).Error
}

func (r *orderRepo) FindAllHajatanOrders(status string, search string) ([]model.HajatanOrder, error) {
	var orders []model.HajatanOrder
	query := r.db.Order("created_at DESC")

	if status != "" && status != "ALL" {
		query = query.Where("status = ?", status)
	}

	if search != "" {
		pattern := "%" + search + "%"
		query = query.Where("id ILIKE ? OR full_name ILIKE ? OR whats_app ILIKE ? OR event_type ILIKE ?", pattern, pattern, pattern, pattern)
	}

	err := query.Find(&orders).Error
	return orders, err
}

func (r *orderRepo) FindHajatanOrderByID(id string) (*model.HajatanOrder, error) {
	var order model.HajatanOrder
	err := r.db.Where("id = ?", id).First(&order).Error
	if err != nil {
		return nil, err
	}
	return &order, nil
}

func (r *orderRepo) UpdateHajatanOrderStatus(id string, status model.OrderStatus) error {
	return r.db.Model(&model.HajatanOrder{}).Where("id = ?", id).Update("status", status).Error
}

func (r *orderRepo) DeleteHajatanOrder(id string) error {
	return r.db.Where("id = ?", id).Delete(&model.HajatanOrder{}).Error
}

func (r *orderRepo) GetCustomerStats() ([]CustomerStat, error) {
	var stats []CustomerStat
	query := `
		SELECT 
			full_name,
			whats_app,
			MAX(address) as address,
			COUNT(id) as total_orders,
			SUM(grand_total) as total_spent,
			TO_CHAR(MAX(created_at), 'DD Mon YYYY, HH24:MI') as last_order_at
		FROM orders
		GROUP BY full_name, whats_app
		ORDER BY total_spent DESC, total_orders DESC
	`
	err := r.db.Raw(query).Scan(&stats).Error
	return stats, err
}

func (r *orderRepo) CountOrders() (int64, error) {
	var count int64
	err := r.db.Model(&model.Order{}).Count(&count).Error
	return count, err
}

// StockDeduction adalah pengurangan stok satu baris pesanan.
type StockDeduction struct {
	ProductID uint
	VariantID *string
	Quantity  int
	Name      string
}

// InsufficientStockError dikembalikan saat stok tidak cukup.
type InsufficientStockError struct{ Name string }

func (e *InsufficientStockError) Error() string {
	return "stok " + e.Name + " tidak mencukupi"
}

// CreateOrderWithStock mengurangi stok secara atomik lalu menyimpan pesanan dalam satu transaksi.
func (r *orderRepo) CreateOrderWithStock(order *model.Order, deductions []StockDeduction) error {
	return r.db.Transaction(func(tx *gorm.DB) error {
		for _, d := range deductions {
			var res *gorm.DB
			if d.VariantID != nil {
				res = tx.Model(&model.ProductVariant{}).
					Where("id = ? AND product_id = ? AND stock >= ?", *d.VariantID, d.ProductID, d.Quantity).
					UpdateColumn("stock", gorm.Expr("stock - ?", d.Quantity))
			} else {
				res = tx.Model(&model.Product{}).
					Where("id = ? AND stock >= ?", d.ProductID, d.Quantity).
					UpdateColumn("stock", gorm.Expr("stock - ?", d.Quantity))
			}
			if res.Error != nil {
				return res.Error
			}
			if res.RowsAffected == 0 {
				return &InsufficientStockError{Name: d.Name}
			}
		}
		return tx.Create(order).Error
	})
}
