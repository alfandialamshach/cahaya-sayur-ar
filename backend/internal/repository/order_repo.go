package repository

import (
	"cmp"
	"slices"

	"cahaya-sayur-backend/internal/model"

	"gorm.io/gorm"
	"gorm.io/gorm/clause"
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

	FindOrdersByUser(userID uint) ([]model.Order, error)
	FindHajatanOrdersByUser(userID uint) ([]model.HajatanOrder, error)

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
	query := r.db.Preload("Items").Order("created_at DESC").Limit(maxAdminOrders)

	if status != "" && status != "ALL" {
		query = query.Where("status = ?", status)
	}

	if search != "" {
		pattern := likePattern(search)
		query = query.Where("id ILIKE ? OR full_name ILIKE ? OR whats_app ILIKE ?", pattern, pattern, pattern)
	}

	err := query.Find(&orders).Error
	return orders, err
}

// maxAdminOrders membatasi daftar pesanan admin (terbaru dulu) agar respons tidak tumbuh tanpa batas.
// shortcut: batas tetap tanpa halaman berikutnya; tambah paginasi bila pesanan melewati ini.
const maxAdminOrders = 500

// maxOrdersPerUser membatasi riwayat yang dikembalikan agar respons tetap kecil.
const maxOrdersPerUser = 100

func (r *orderRepo) FindOrdersByUser(userID uint) ([]model.Order, error) {
	var orders []model.Order
	err := r.db.Preload("Items").Where("user_id = ?", userID).Order("created_at DESC").Limit(maxOrdersPerUser).Find(&orders).Error
	return orders, err
}

func (r *orderRepo) FindHajatanOrdersByUser(userID uint) ([]model.HajatanOrder, error) {
	var orders []model.HajatanOrder
	err := r.db.Where("user_id = ?", userID).Order("created_at DESC").Limit(maxOrdersPerUser).Find(&orders).Error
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

// lockOrder mengunci baris pesanan sampai transaksi selesai agar dua perubahan status tidak saling timpa.
func lockOrder(tx *gorm.DB, id string) (*model.Order, error) {
	var order model.Order
	if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).Where("id = ?", id).First(&order).Error; err != nil {
		return nil, err
	}
	return &order, nil
}

// restock mengembalikan stok barang pesanan (varian bila ada, produk bila tidak).
func restock(tx *gorm.DB, orderID string) error {
	var items []model.OrderItem
	if err := tx.Where("order_id = ?", orderID).Find(&items).Error; err != nil {
		return err
	}
	for _, it := range items {
		if it.ProductID == nil {
			continue
		}
		var res *gorm.DB
		if it.VariantID != nil {
			res = tx.Model(&model.ProductVariant{}).Where("id = ? AND product_id = ?", *it.VariantID, *it.ProductID).
				UpdateColumn("stock", gorm.Expr("stock + ?", it.Quantity))
		} else {
			res = tx.Model(&model.Product{}).Where("id = ?", *it.ProductID).
				UpdateColumn("stock", gorm.Expr("stock + ?", it.Quantity))
		}
		if res.Error != nil {
			return res.Error
		}
	}
	return nil
}

// UpdateOrderStatus memeriksa alur status dan, bila pesanan dibatalkan, mengembalikan stok (satu transaksi).
func (r *orderRepo) UpdateOrderStatus(id string, next model.OrderStatus) error {
	return r.db.Transaction(func(tx *gorm.DB) error {
		order, err := lockOrder(tx, id)
		if err != nil {
			return err
		}
		if !order.Status.CanBecome(next) {
			return &InvalidTransitionError{From: order.Status, To: next}
		}
		if next == model.StatusDibatalkan {
			if err := restock(tx, id); err != nil {
				return err
			}
		}
		return tx.Model(&model.Order{}).Where("id = ?", id).Update("status", next).Error
	})
}

// DeleteOrder menghapus pesanan; pesanan yang masih aktif mengembalikan stoknya lebih dulu.
func (r *orderRepo) DeleteOrder(id string) error {
	return r.db.Transaction(func(tx *gorm.DB) error {
		order, err := lockOrder(tx, id)
		if err != nil {
			return err
		}
		if order.Status == model.StatusSelesai {
			return ErrOrderFinal
		}
		if order.Status == model.StatusPending || order.Status == model.StatusDiproses {
			if err := restock(tx, id); err != nil {
				return err
			}
		}
		return tx.Where("id = ?", id).Delete(&model.Order{}).Error
	})
}

func (r *orderRepo) CreateHajatanOrder(hajatan *model.HajatanOrder) error {
	return r.db.Create(hajatan).Error
}

func (r *orderRepo) FindAllHajatanOrders(status string, search string) ([]model.HajatanOrder, error) {
	var orders []model.HajatanOrder
	query := r.db.Order("created_at DESC").Limit(maxAdminOrders)

	if status != "" && status != "ALL" {
		query = query.Where("status = ?", status)
	}

	if search != "" {
		pattern := likePattern(search)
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

func (r *orderRepo) UpdateHajatanOrderStatus(id string, next model.OrderStatus) error {
	return r.db.Transaction(func(tx *gorm.DB) error {
		var order model.HajatanOrder
		if err := tx.Clauses(clause.Locking{Strength: "UPDATE"}).Where("id = ?", id).First(&order).Error; err != nil {
			return err
		}
		if !order.Status.CanBecome(next) {
			return &InvalidTransitionError{From: order.Status, To: next}
		}
		return tx.Model(&model.HajatanOrder{}).Where("id = ?", id).Update("status", next).Error
	})
}

func (r *orderRepo) DeleteHajatanOrder(id string) error {
	return affected(r.db.Where("id = ?", id).Delete(&model.HajatanOrder{}))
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
		WHERE status <> 'DIBATALKAN'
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

// sortedDeductions mengembalikan salinan terurut menurut (ProductID, VariantID); tanpa varian lebih dulu.
func sortedDeductions(in []StockDeduction) []StockDeduction {
	out := slices.Clone(in)
	variant := func(d StockDeduction) string {
		if d.VariantID == nil {
			return ""
		}
		return *d.VariantID
	}
	slices.SortFunc(out, func(a, b StockDeduction) int {
		return cmp.Or(cmp.Compare(a.ProductID, b.ProductID), cmp.Compare(variant(a), variant(b)))
	})
	return out
}

// CreateOrderWithStock mengurangi stok secara atomik lalu menyimpan pesanan dalam satu transaksi.
func (r *orderRepo) CreateOrderWithStock(order *model.Order, deductions []StockDeduction) error {
	// Urutan kunci baris harus sama di semua transaksi; keranjang berbeda urutan bisa saling menunggu (deadlock).
	deductions = sortedDeductions(deductions)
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
