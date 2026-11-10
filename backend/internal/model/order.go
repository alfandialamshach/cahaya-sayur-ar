package model

import "time"

type OrderStatus string

const (
	StatusPending   OrderStatus = "PENDING"
	StatusDiproses  OrderStatus = "DIPROSES"
	StatusSelesai   OrderStatus = "SELESAI"
	StatusDibatalkan OrderStatus = "DIBATALKAN"
)

type Order struct {
	ID                  string      `gorm:"primaryKey;size:50" json:"id"`
	Type                string      `gorm:"size:20;default:'checkout'" json:"type"` // "checkout"
	Status              OrderStatus `gorm:"size:20;default:'PENDING';index" json:"status"`
	FullName            string      `gorm:"size:150;not null" json:"fullName"`
	WhatsApp            string      `gorm:"size:50;not null;index" json:"whatsapp"`
	Address             string      `gorm:"type:text;not null" json:"address"`
	SubDistrict         string      `gorm:"size:100" json:"subDistrict"`
	City                string      `gorm:"size:100" json:"city"`
	DeliveryTime        string      `gorm:"size:100" json:"deliveryTime"`
	PaymentMethod       string      `gorm:"size:50" json:"paymentMethod"`
	ShippingZoneName    string      `gorm:"size:150" json:"shippingZoneName"`
	BaseShippingFee     float64     `json:"baseShippingFee"`
	FreeShippingSubsidy float64     `json:"freeShippingSubsidy"`
	NetShippingFee      float64     `json:"netShippingFee"`
	Subtotal            float64     `json:"subtotal"`
	GrandTotal          float64     `json:"grandTotal"`
	PromoCode           string      `gorm:"size:50" json:"promoCode,omitempty"`
	PromoDiscount       float64     `json:"promoDiscount,omitempty"`
	Notes               string      `gorm:"type:text" json:"notes"`
	Items               []OrderItem `gorm:"foreignKey:OrderID;constraint:OnDelete:CASCADE" json:"items"`
	CreatedAt           time.Time   `json:"createdAt"`
	UpdatedAt           time.Time   `json:"updatedAt"`
}

type OrderItem struct {
	ID          uint    `gorm:"primaryKey" json:"id"`
	OrderID     string  `gorm:"size:50;not null;index" json:"orderId"`
	ProductID   *uint   `json:"productId,omitempty"`
	VariantID   *string `gorm:"size:50" json:"variantId,omitempty"`
	ProductName string  `gorm:"size:200;not null" json:"name"`
	Unit        string  `gorm:"size:50" json:"unit"`
	Price       float64 `gorm:"not null" json:"price"`
	Quantity    int     `gorm:"not null" json:"quantity"`
	Subtotal    float64 `gorm:"not null" json:"subtotal"`
}

type HajatanOrder struct {
	ID             string      `gorm:"primaryKey;size:50" json:"id"`
	Type           string      `gorm:"size:20;default:'hajatan'" json:"type"`
	Status         OrderStatus `gorm:"size:20;default:'PENDING';index" json:"status"`
	FullName       string      `gorm:"size:150;not null" json:"fullName"`
	WhatsApp       string      `gorm:"size:50;not null;index" json:"whatsapp"`
	EventType      string      `gorm:"size:100;not null" json:"eventType"`
	EventDate      string      `gorm:"size:50;not null" json:"eventDate"`
	EventTime      string      `gorm:"size:50" json:"eventTime"`
	Budget         string      `gorm:"size:100" json:"budget"`
	Address        string      `gorm:"type:text;not null" json:"address"`
	RequestDetails string      `gorm:"type:text;not null" json:"requestDetails"`
	Notes          string      `gorm:"type:text" json:"notes"`
	CreatedAt      time.Time   `json:"createdAt"`
	UpdatedAt      time.Time   `json:"updatedAt"`
}

type UpdateStatusRequest struct {
	Status OrderStatus `json:"status" binding:"required"`
}

