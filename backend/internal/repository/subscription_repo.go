package repository

import (
	"time"

	"cahaya-sayur-backend/internal/model"

	"gorm.io/gorm"
)

type SubscriptionRepository interface {
	ListByUser(userID uint) ([]model.Subscription, error)
	CountActive(userID uint) (int64, error)
	Exists(userID uint, orderID string, weekday int) (bool, error)
	Create(s *model.Subscription) error
	// SetActive dan Delete hanya menyentuh langganan milik userID (ErrNotFound bila bukan miliknya).
	SetActive(userID, id uint, active bool) error
	Delete(userID, id uint) error
	// Due: langganan aktif untuk hari antar weekday yang belum diingatkan sejak remindedBefore.
	Due(weekday int, remindedBefore time.Time) ([]model.SubscriptionDue, error)
	MarkReminded(id uint, at time.Time) error
}

type subscriptionRepo struct{ db *gorm.DB }

func NewSubscriptionRepository(db *gorm.DB) SubscriptionRepository { return &subscriptionRepo{db: db} }

func (r *subscriptionRepo) ListByUser(userID uint) ([]model.Subscription, error) {
	var out []model.Subscription
	err := r.db.Where("user_id = ?", userID).Order("weekday, id").Find(&out).Error
	return out, err
}

func (r *subscriptionRepo) CountActive(userID uint) (int64, error) {
	var n int64
	err := r.db.Model(&model.Subscription{}).Where("user_id = ? AND active", userID).Count(&n).Error
	return n, err
}

func (r *subscriptionRepo) Exists(userID uint, orderID string, weekday int) (bool, error) {
	var n int64
	err := r.db.Model(&model.Subscription{}).
		Where("user_id = ? AND order_id = ? AND weekday = ?", userID, orderID, weekday).Count(&n).Error
	return n > 0, err
}

func (r *subscriptionRepo) Create(s *model.Subscription) error { return r.db.Create(s).Error }

func (r *subscriptionRepo) SetActive(userID, id uint, active bool) error {
	return affected(r.db.Model(&model.Subscription{}).Where("id = ? AND user_id = ?", id, userID).Update("active", active))
}

func (r *subscriptionRepo) Delete(userID, id uint) error {
	return affected(r.db.Where("id = ? AND user_id = ?", id, userID).Delete(&model.Subscription{}))
}

func (r *subscriptionRepo) Due(weekday int, remindedBefore time.Time) ([]model.SubscriptionDue, error) {
	var out []model.SubscriptionDue
	err := r.db.Table("subscriptions AS s").
		Select("s.*, o.full_name, o.whats_app").
		Joins("JOIN orders o ON o.id = s.order_id").
		Where("s.active AND s.weekday = ? AND (s.last_reminded_at IS NULL OR s.last_reminded_at < ?)", weekday, remindedBefore).
		Order("s.id").Scan(&out).Error
	return out, err
}

func (r *subscriptionRepo) MarkReminded(id uint, at time.Time) error {
	return r.db.Model(&model.Subscription{}).Where("id = ?", id).Update("last_reminded_at", at).Error
}
