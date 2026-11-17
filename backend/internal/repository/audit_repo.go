package repository

import (
	"cahaya-sayur-backend/internal/model"

	"gorm.io/gorm"
)

type AuditRepository interface {
	Create(entry *model.AuditLog) error
	// Recent mengembalikan catatan terbaru lebih dulu, paling banyak limit.
	Recent(limit int) ([]model.AuditLog, error)
}

type auditRepo struct{ db *gorm.DB }

func NewAuditRepository(db *gorm.DB) AuditRepository { return &auditRepo{db: db} }

func (r *auditRepo) Create(entry *model.AuditLog) error { return r.db.Create(entry).Error }

func (r *auditRepo) Recent(limit int) ([]model.AuditLog, error) {
	var out []model.AuditLog
	err := r.db.Order("id DESC").Limit(limit).Find(&out).Error
	return out, err
}
