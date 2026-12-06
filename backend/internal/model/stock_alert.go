package model

import "time"

// StockAlert: pembeli minta dikabari lewat WhatsApp saat produk yang habis tersedia lagi.
// NotifiedAt nil = masih menunggu; satu nomor hanya punya satu permintaan aktif per produk.
type StockAlert struct {
	ID         uint      `gorm:"primaryKey"`
	ProductID  uint      `gorm:"not null"`
	WhatsApp   string    `gorm:"size:20;not null"` // ternormalisasi 62xxxx
	CreatedAt  time.Time `gorm:"not null"`
	NotifiedAt *time.Time
}
