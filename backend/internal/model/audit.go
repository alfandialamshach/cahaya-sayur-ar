package model

import "time"

// AuditLog mencatat satu aksi tulis admin: siapa, apa, terhadap apa, dari mana, dan hasilnya.
// Tidak menyimpan isi body (bisa memuat data pribadi); Detail hanya diisi handler bila perlu (mis. status baru).
type AuditLog struct {
	ID        uint      `gorm:"primaryKey" json:"id"`
	CreatedAt time.Time `gorm:"index" json:"createdAt"`
	Actor     string    `gorm:"size:100" json:"actor"`
	Action    string    `gorm:"size:200" json:"action"` // "METHOD /pola/rute", mis. "PATCH /api/v1/admin/orders/:id/status"
	Target    string    `gorm:"size:100" json:"target,omitempty"`
	Detail    string    `gorm:"size:200" json:"detail,omitempty"`
	IP        string    `gorm:"size:64" json:"ip"`
	Status    int       `json:"status"`
}

func (AuditLog) TableName() string { return "admin_audit_logs" }
