package model

import (
	"time"
)

type User struct {
	ID       uint   `gorm:"primaryKey" json:"id"`
	Username string `gorm:"uniqueIndex;size:100;not null" json:"username"`
	Password string `gorm:"size:255" json:"-"`
	FullName string `gorm:"size:150" json:"fullName"`
	Email    string `gorm:"index;size:150" json:"email"`
	Phone    string `gorm:"size:50" json:"phone"`
	GoogleID string `gorm:"index;size:150" json:"googleId"`
	Avatar   string `gorm:"size:255" json:"avatar"`
	Role     string `gorm:"size:50;default:'customer'" json:"role"` // 'admin' atau 'customer'
	// TokenVersion naik saat logout; JWT dengan versi lama langsung tidak berlaku (pencabutan sesi).
	TokenVersion int       `gorm:"not null;default:0" json:"-"`
	CreatedAt    time.Time `json:"createdAt"`
	UpdatedAt    time.Time `json:"updatedAt"`
}

type LoginRequest struct {
	Username string `json:"username" binding:"required"`
	Password string `json:"password" binding:"required"`
}

type RegisterRequest struct {
	FullName string `json:"fullName" binding:"required,max=150"`
	Email    string `json:"email" binding:"required,max=150"`
	Password string `json:"password" binding:"required,min=8,max=72"` // bcrypt memotong di 72 byte
	Phone    string `json:"phone" binding:"max=50"`
}

type LoginResponse struct {
	Token string `json:"-"` // dikirim lewat cookie HttpOnly, bukan body
	User  User   `json:"user"`
}

// GoogleAuthRequest hanya membawa ID token; identitas diambil dari token yang diverifikasi server.
type GoogleAuthRequest struct {
	IDToken string `json:"idToken" binding:"required"`
}

type AdminOTPRequest struct {
	Phone string `json:"phone" binding:"required"`
	PIN   string `json:"pin" binding:"required"`
	// ClientIP diisi handler (bukan dari body): kegagalan PIN dihitung per IP + nomor.
	ClientIP string `json:"-"`
}

type AdminVerifyOTPRequest struct {
	Phone   string `json:"phone" binding:"required"`
	OTPCode string `json:"otpCode" binding:"required"`
}

type AuthResponse struct {
	Token   string `json:"-"` // dikirim lewat cookie HttpOnly, bukan body
	User    User   `json:"user"`
	Message string `json:"message,omitempty"`
}
