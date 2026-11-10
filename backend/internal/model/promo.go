package model

import "time"

type PromoCode struct {
	ID                    string    `gorm:"primaryKey;size:50" json:"id"`
	Code                  string    `gorm:"uniqueIndex;size:50;not null" json:"code"`
	DiscountType          string    `gorm:"size:20;not null" json:"discountType"` // "percentage" | "fixed"
	DiscountValue         float64   `gorm:"not null" json:"discountValue"`
	MinSubtotal           float64   `gorm:"default:0" json:"minSubtotal"`
	IsActive              bool      `gorm:"default:true;index" json:"isActive"`
	Description           string    `gorm:"type:text" json:"description"`
	ApplicableScope       string    `gorm:"size:20;default:'all'" json:"applicableScope"` // "all" | "category" | "product"
	ApplicableCategory    string    `gorm:"size:50" json:"applicableCategory,omitempty"`
	ApplicableProductID   *uint     `json:"applicableProductId,omitempty"`
	ApplicableProductName string    `gorm:"size:150" json:"applicableProductName,omitempty"`
	CreatedAt             time.Time `json:"createdAt"`
	UpdatedAt             time.Time `json:"updatedAt"`
}

type PromoValidateRequest struct {
	Code     string             `json:"code" binding:"required"`
	Subtotal float64            `json:"subtotal" binding:"required"`
	Items    []PromoItemRequest `json:"items"`
}

type PromoItemRequest struct {
	ProductID uint    `json:"productId"`
	Category  string  `json:"category"`
	Price     float64 `json:"price"`
	Quantity  int     `json:"quantity"`
}

type PromoValidateResponse struct {
	IsValid        bool       `json:"isValid"`
	Message        string     `json:"message"`
	DiscountAmount float64    `json:"discountAmount"`
	Promo          *PromoCode `json:"promo,omitempty"`
}

