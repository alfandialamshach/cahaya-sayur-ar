package model

import "time"

type Product struct {
	ID            uint             `gorm:"primaryKey" json:"id"`
	Name          string           `gorm:"size:200;not null" json:"name"`
	Slug          string           `gorm:"uniqueIndex;size:200;not null" json:"slug"`
	Description   string           `gorm:"type:text" json:"description"`
	Price         float64          `gorm:"not null" json:"price"`
	OriginalPrice *float64         `json:"originalPrice"`
	Category      string           `gorm:"size:50;not null;index" json:"category"`
	CategoryName  string           `gorm:"size:100;not null" json:"categoryName"`
	Unit          string           `gorm:"size:50;not null" json:"unit"`
	Image         string           `gorm:"type:text" json:"image"`
	Stock         int              `gorm:"default:0" json:"stock"`
	Featured      bool             `gorm:"default:false;index" json:"featured"`
	IsNew         bool             `gorm:"default:false" json:"isNew"`
	Rating        float64          `gorm:"default:5.0" json:"rating"`
	ReviewsCount  int              `gorm:"default:0" json:"reviewsCount"`
	Origin        string           `gorm:"size:100" json:"origin"`
	Variants      []ProductVariant `gorm:"foreignKey:ProductID;constraint:OnDelete:CASCADE" json:"variants,omitempty"`
	CreatedAt     time.Time        `json:"createdAt"`
	UpdatedAt     time.Time        `json:"updatedAt"`
}

type ProductVariant struct {
	ID            string   `gorm:"primaryKey;size:50" json:"id"`
	ProductID     uint     `gorm:"not null;index" json:"productId"`
	Name          string   `gorm:"size:100;not null" json:"name"`
	Price         float64  `gorm:"not null" json:"price"`
	OriginalPrice *float64 `json:"originalPrice"`
	Unit          string   `gorm:"size:50" json:"unit"`
	Stock         int      `gorm:"default:0" json:"stock"`
}
