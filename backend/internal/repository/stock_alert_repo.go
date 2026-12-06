package repository

import (
	"time"

	"cahaya-sayur-backend/internal/model"

	"gorm.io/gorm"
	"gorm.io/gorm/clause"
)

type StockAlertRepository interface {
	// Create mengabaikan permintaan ganda (nomor yang sama masih menunggu produk yang sama).
	Create(alert *model.StockAlert) error
	Pending(productID uint) ([]model.StockAlert, error)
	MarkNotified(id uint) error
}

type stockAlertRepo struct{ db *gorm.DB }

func NewStockAlertRepository(db *gorm.DB) StockAlertRepository { return &stockAlertRepo{db: db} }

func (r *stockAlertRepo) Create(alert *model.StockAlert) error {
	return r.db.Clauses(clause.OnConflict{DoNothing: true}).Create(alert).Error
}

func (r *stockAlertRepo) Pending(productID uint) ([]model.StockAlert, error) {
	var out []model.StockAlert
	err := r.db.Where("product_id = ? AND notified_at IS NULL", productID).Order("id").Find(&out).Error
	return out, err
}

func (r *stockAlertRepo) MarkNotified(id uint) error {
	return r.db.Model(&model.StockAlert{}).Where("id = ?", id).Update("notified_at", time.Now()).Error
}
