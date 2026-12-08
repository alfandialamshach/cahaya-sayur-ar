package model

import "time"

// SlotCutoff: pesanan untuk tanggal antar D diterima sampai jam Time (WIB) pada hari D-DaysBefore.
type SlotCutoff struct {
	Time       string `json:"time"`
	DaysBefore int    `json:"daysBefore"`
}

type StoreSettings struct {
	ID           uint   `gorm:"primaryKey" json:"id"`
	IsClosed     bool   `gorm:"default:false" json:"isClosed"`
	ClosedNotice string `gorm:"type:text" json:"closedNotice"`
	ReopenDate   string `gorm:"size:100" json:"reopenDate"`
	// DeliveryCutoffs: batas jam pesan per slot antar; slot tanpa isian tidak diberi tanggal.
	DeliveryCutoffs map[string]SlotCutoff `gorm:"type:text;serializer:json" json:"deliveryCutoffs"`
	// NextDeliveryDates dihitung saat dibaca (YYYY-MM-DD per slot), tidak disimpan.
	NextDeliveryDates map[string]string `gorm:"-" json:"nextDeliveryDates,omitempty"`
	UpdatedAt         time.Time         `json:"updatedAt"`
}

type UpdateStoreSettingsRequest struct {
	IsClosed     *bool  `json:"isClosed"`
	ClosedNotice string `json:"closedNotice"`
	ReopenDate   string `json:"reopenDate"`
	// DeliveryCutoffs nil = tidak diubah; objek kosong = hapus semua.
	DeliveryCutoffs *map[string]SlotCutoff `json:"deliveryCutoffs"`
}
