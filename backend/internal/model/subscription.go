package model

import "time"

// Subscription: pengingat belanja mingguan. Pembeli memilih satu pesanan lamanya dan hari antar; sehari sebelumnya
// ia dikirimi WA berisi tautan "pesan lagi" (pesanan tidak dibuat otomatis: stok, harga, dan bayar tetap dikonfirmasi pembeli).
type Subscription struct {
	ID             uint       `gorm:"primaryKey" json:"id"`
	UserID         uint       `gorm:"not null;index" json:"-"`
	OrderID        string     `gorm:"size:50;not null" json:"orderId"`
	Weekday        int        `gorm:"not null" json:"weekday"` // hari antar, 0 = Minggu ... 6 = Sabtu
	Active         bool       `gorm:"not null;default:true" json:"active"`
	LastRemindedAt *time.Time `json:"lastRemindedAt,omitempty"`
	CreatedAt      time.Time  `json:"createdAt"`
}

// SubscriptionDue: langganan yang perlu diingatkan, dengan nama dan nomor WA dari pesanan sumbernya.
type SubscriptionDue struct {
	Subscription
	FullName string
	WhatsApp string
}
