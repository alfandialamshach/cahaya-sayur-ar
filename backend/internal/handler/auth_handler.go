package handler

import (
	"errors"
	"log/slog"
	"net/http"
	"time"

	"cahaya-sayur-backend/internal/config"
	"cahaya-sayur-backend/internal/middleware"
	"cahaya-sayur-backend/internal/model"
	"cahaya-sayur-backend/internal/service"

	"github.com/gin-gonic/gin"
)

type AuthHandler struct {
	authService service.AuthService
	cfg         *config.Config
}

func NewAuthHandler(authService service.AuthService, cfg *config.Config) *AuthHandler {
	return &AuthHandler{authService: authService, cfg: cfg}
}

// startSession menaruh JWT di cookie HttpOnly. Masa berlaku cookie mengikuti peran akun.
func (h *AuthHandler) startSession(c *gin.Context, token string, role string) {
	ttl := service.CustomerSessionTTL
	if role != "customer" {
		ttl = time.Duration(h.cfg.JWTExpirationHours) * time.Hour
	}
	middleware.SetSession(c, h.cfg, token, ttl)
}

// 1. Standar Login Password (Email / Username & Password)
func (h *AuthHandler) Login(c *gin.Context) {
	var req model.LoginRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Format request tidak valid"})
		return
	}

	res, err := h.authService.Login(req)
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": err.Error()})
		return
	}

	h.startSession(c, res.Token, res.User.Role)
	c.JSON(http.StatusOK, gin.H{
		"message": "Login berhasil",
		"data":    res,
	})
}

// 2. Standar Pendaftaran Akun Baru (Register Form)
func (h *AuthHandler) Register(c *gin.Context) {
	var req model.RegisterRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Mohon lengkapi seluruh formulir pendaftaran"})
		return
	}

	res, err := h.authService.Register(req)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	h.startSession(c, res.Token, res.User.Role)
	c.JSON(http.StatusCreated, gin.H{
		"message": res.Message,
		"data":    res,
	})
}

// 3. Google OAuth untuk Pembeli (Login / Bikin Akun Lewat Google)
func (h *AuthHandler) GoogleLogin(c *gin.Context) {
	var req model.GoogleAuthRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Format Google auth tidak valid"})
		return
	}

	res, err := h.authService.GoogleAuth(c.Request.Context(), req)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	h.startSession(c, res.Token, res.User.Role)
	c.JSON(http.StatusOK, gin.H{
		"message": res.Message,
		"data":    res,
	})
}

// 4. Admin Request OTP Telepon / WhatsApp
func (h *AuthHandler) AdminRequestOTP(c *gin.Context) {
	var req model.AdminOTPRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Mohon isi nomor telepon dan PIN keamanan"})
		return
	}

	req.ClientIP = c.ClientIP()
	message, err := h.authService.RequestAdminOTP(req)
	if err != nil {
		c.JSON(authErrorStatus(err), gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"message": message,
	})
}

// 5. Admin Verify OTP Telepon
func (h *AuthHandler) AdminVerifyOTP(c *gin.Context) {
	var req model.AdminVerifyOTPRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Mohon lengkapi kode OTP"})
		return
	}

	res, err := h.authService.VerifyAdminOTP(req)
	if err != nil {
		c.JSON(authErrorStatus(err), gin.H{"error": err.Error()})
		return
	}

	h.startSession(c, res.Token, res.User.Role)
	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"message": res.Message,
		"data":    res,
	})
}

// 6. Profil Admin / Token Verify
func (h *AuthHandler) GetMe(c *gin.Context) {
	username, _ := c.Get("username")
	role, _ := c.Get("role")

	c.JSON(http.StatusOK, gin.H{
		"data": gin.H{
			"username": username,
			"role":     role,
		},
	})
}

// 7. Logout: cabut semua sesi akun (token_version naik) dan hapus cookie.
func (h *AuthHandler) Logout(c *gin.Context) {
	if cookie, err := c.Cookie(middleware.SessionCookie); err == nil {
		if claims, err := h.authService.VerifyToken(cookie); err == nil {
			if sub, ok := (*claims)["sub"].(float64); ok {
				if err := h.authService.Logout(uint(sub)); err != nil {
					slog.Error("gagal mencabut sesi", "err", err, "user_id", uint(sub))
				}
			}
		}
	}
	middleware.ClearSession(c, h.cfg)
	c.JSON(http.StatusOK, gin.H{"message": "Anda sudah keluar"})
}

// 8. Profil akun yang sedang masuk (dipakai frontend untuk memulihkan sesi dari cookie).
func (h *AuthHandler) Me(c *gin.Context) {
	id, _ := c.Get("userID")
	uid, ok := id.(float64) // klaim "sub" dari JWT berupa angka
	if !ok {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Sesi tidak valid"})
		return
	}
	user, err := h.authService.Profile(uint(uid))
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Sesi tidak valid"})
		return
	}
	c.JSON(http.StatusOK, gin.H{"data": user})
}

// 9. Sesi saat ini untuk frontend: 200 dengan data null bila belum masuk (tamu tidak memicu error 401).
func (h *AuthHandler) Session(c *gin.Context) {
	guest := func() { c.JSON(http.StatusOK, gin.H{"data": nil}) }
	cookie, err := c.Cookie(middleware.SessionCookie)
	if err != nil {
		guest()
		return
	}
	claims, err := h.authService.VerifyToken(cookie)
	if err != nil || !h.authService.SessionValid(*claims) {
		guest()
		return
	}
	sub, ok := (*claims)["sub"].(float64)
	if !ok {
		guest()
		return
	}
	user, err := h.authService.Profile(uint(sub))
	if err != nil {
		guest()
		return
	}
	c.JSON(http.StatusOK, gin.H{"data": user})
}

func authErrorStatus(err error) int {
	if errors.Is(err, service.ErrTooManyAttempts) {
		return http.StatusTooManyRequests
	}
	return http.StatusUnauthorized
}
