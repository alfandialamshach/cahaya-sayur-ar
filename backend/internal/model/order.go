package model

import "time"

const (
	PaymentUnpaid = "UNPAID"
	PaymentPaid   = "PAID"
	PaymentFailed = "FAILED"

	PaymentMethodDoku = "DOKU"
)

type OrderStatus string

const (
	StatusPending    OrderStatus = "PENDING"
	StatusDiproses   OrderStatus = "DIPROSES"
	StatusSelesai    OrderStatus = "SELESAI"
	StatusDibatalkan OrderStatus = "DIBATALKAN"
)

type Order struct {
	ID           string      `gorm:"primaryKey;size:50" json:"id"`
	Type         string      `gorm:"size:20;default:'checkout'" json:"type"` // "checkout"
	Status       OrderStatus `gorm:"size:20;default:'PENDING';index" json:"status"`
	FullName     string      `gorm:"size:150;not null" json:"fullName"`
	WhatsApp     string      `gorm:"size:50;not null;index" json:"whatsapp"`
	Address      string      `gorm:"type:text;not null" json:"address"`
	SubDistrict  string      `gorm:"size:100" json:"subDistrict"`
	City         string      `gorm:"size:100" json:"city"`
	DeliveryTime string      `gorm:"size:100" json:"deliveryTime"`
	// DeliveryDate (YYYY-MM-DD, WIB) dihitung server dari batas jam pesan; kosong bila belum diatur.
	DeliveryDate        string  `gorm:"size:10;not null;default:''" json:"deliveryDate,omitempty"`
	PaymentMethod       string  `gorm:"size:50" json:"paymentMethod"`
	ShippingZoneName    string  `gorm:"size:150" json:"shippingZoneName"`
	BaseShippingFee     float64 `json:"baseShippingFee"`
	FreeShippingSubsidy float64 `json:"freeShippingSubsidy"`
	NetShippingFee      float64 `json:"netShippingFee"`
	Subtotal            float64 `json:"subtotal"`
	GrandTotal          float64 `json:"grandTotal"`
	PromoCode           string  `gorm:"size:50" json:"promoCode,omitempty"`
	PromoDiscount       float64 `json:"promoDiscount,omitempty"`
	Notes               string  `gorm:"type:text" json:"notes"`
	// Pembayaran online (DOKU). PaymentMethod "DOKU" = bayar lewat halaman DOKU; selain itu dikonfirmasi manual.
	PaymentStatus    string     `gorm:"size:20;not null;default:'UNPAID'" json:"paymentStatus"`
	PaidAt           *time.Time `json:"paidAt,omitempty"`
	PaymentURL       string     `gorm:"type:text" json:"-"`
	PaymentExpiresAt *time.Time `json:"-"`
	// UserID: akun pembeli yang sedang masuk saat memesan (nil = tamu). Tidak pernah dari klien.
	UserID    *uint       `gorm:"index" json:"-"`
	Items     []OrderItem `gorm:"foreignKey:OrderID;constraint:OnDelete:CASCADE" json:"items"`
	CreatedAt time.Time   `json:"createdAt"`
	UpdatedAt time.Time   `json:"updatedAt"`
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
	FullName       string      `gorm:"size:150;not null" json:"fullName" binding:"max=150"`
	WhatsApp       string      `gorm:"size:50;not null;index" json:"whatsapp" binding:"max=50"`
	EventType      string      `gorm:"size:100;not null" json:"eventType" binding:"max=100"`
	EventDate      string      `gorm:"size:50;not null" json:"eventDate" binding:"max=50"`
	EventTime      string      `gorm:"size:50" json:"eventTime" binding:"max=50"`
	Budget         string      `gorm:"size:100" json:"budget" binding:"max=100"`
	Address        string      `gorm:"type:text;not null" json:"address" binding:"max=500"`
	RequestDetails string      `gorm:"type:text;not null" json:"requestDetails" binding:"max=4000"`
	Notes          string      `gorm:"type:text" json:"notes" binding:"max=1000"`
	UserID         *uint       `gorm:"index" json:"-"`
	CreatedAt      time.Time   `json:"createdAt"`
	UpdatedAt      time.Time   `json:"updatedAt"`
}

type UpdateStatusRequest struct {
	Status OrderStatus `json:"status" binding:"required,oneof=PENDING DIPROSES SELESAI DIBATALKAN"`
}

// CreateOrderRequest adalah satu-satunya input pembuatan pesanan dari klien.
// Harga, nama produk, ongkir, diskon, total, status, dan ID dihitung server.
type CreateOrderRequest struct {
	FullName       string `json:"fullName" binding:"required,max=150"`
	WhatsApp       string `json:"whatsapp" binding:"required,max=50"`
	Address        string `json:"address" binding:"required,max=500"`
	SubDistrict    string `json:"subDistrict" binding:"max=100"`
	City           string `json:"city" binding:"max=100"`
	DeliveryTime   string `json:"deliveryTime" binding:"max=100"`
	DeliverySlot   string `json:"deliverySlot" binding:"omitempty,oneof=subuh pagi sore"`
	PaymentMethod  string `json:"paymentMethod" binding:"max=50"`
	ShippingZoneID string `json:"shippingZoneId" binding:"required,max=50"`
	PromoCode      string `json:"promoCode" binding:"max=50"`
	Notes          string `json:"notes" binding:"max=1000"`
	// UserID diisi handler dari sesi, bukan dari body.
	UserID *uint                    `json:"-"`
	Items  []CreateOrderItemRequest `json:"items" binding:"required,min=1,max=100,dive"`
}

type CreateOrderItemRequest struct {
	ProductID uint    `json:"productId" binding:"required"`
	VariantID *string `json:"variantId" binding:"omitempty,max=50"`
	Quantity  int     `json:"quantity" binding:"required,min=1,max=1000"`
	Note      string  `json:"note" binding:"max=200"`
}

// transitions: status akhir (SELESAI, DIBATALKAN) tidak bisa diubah lagi.
var transitions = map[OrderStatus][]OrderStatus{
	StatusPending:  {StatusDiproses, StatusSelesai, StatusDibatalkan},
	StatusDiproses: {StatusSelesai, StatusDibatalkan},
}

// CanBecome melaporkan apakah pesanan berstatus s boleh dipindah ke next.
func (s OrderStatus) CanBecome(next OrderStatus) bool {
	for _, to := range transitions[s] {
		if to == next {
			return true
		}
	}
	return false
}
