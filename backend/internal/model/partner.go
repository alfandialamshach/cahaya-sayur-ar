package model

import "time"

type Partner struct {
	ID          uint      `gorm:"primaryKey" json:"id"`
	Name        string    `gorm:"size:150;not null" json:"name"`
	Category    string    `gorm:"size:50;not null" json:"category"` // 'Pemasok / Supplier' | 'Warung & Resto' | 'Catering & Hajatan'
	Description string    `gorm:"type:text" json:"description"`
	LogoURL     string    `gorm:"type:text" json:"logoUrl"`
	CreatedAt   time.Time `json:"createdAt"`
	UpdatedAt   time.Time `json:"updatedAt"`
}

