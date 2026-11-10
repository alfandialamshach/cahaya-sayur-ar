package model

import "time"

type StoreSettings struct {
	ID           uint      `gorm:"primaryKey" json:"id"`
	IsClosed     bool      `gorm:"default:false" json:"isClosed"`
	ClosedNotice string    `gorm:"type:text" json:"closedNotice"`
	ReopenDate   string    `gorm:"size:100" json:"reopenDate"`
	UpdatedAt    time.Time `json:"updatedAt"`
}

type UpdateStoreSettingsRequest struct {
	IsClosed     *bool  `json:"isClosed"`
	ClosedNotice string `json:"closedNotice"`
	ReopenDate   string `json:"reopenDate"`
}

