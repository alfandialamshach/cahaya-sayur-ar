package model

import "time"

type Category struct {
	ID          string    `gorm:"primaryKey;size:50" json:"id"`
	Name        string    `gorm:"size:100;not null" json:"name"`
	Slug        string    `gorm:"uniqueIndex;size:100;not null" json:"slug"`
	Description string    `gorm:"type:text" json:"description"`
	IconName    string    `gorm:"size:50" json:"iconName"`
	Gradient    string    `gorm:"size:100" json:"gradient"`
	ItemCount   int       `gorm:"default:0" json:"itemCount"`
	CreatedAt   time.Time `json:"createdAt"`
	UpdatedAt   time.Time `json:"updatedAt"`
}

