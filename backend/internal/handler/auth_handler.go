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

	req.ClientIP = c.ClientIP()
	res, err := h.authService.Login(req)
	if err != nil {
		c.JSON(authErrorStatus(err), gin.H{"error": err.Error()})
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

// POST /auth/forgot-password: selalu 200 dengan pesan sama, apa pun emailnya (anti enumerasi akun).
func (h *AuthHandler) ForgotPassword(c *gin.Context) {
	var req model.ForgotPasswordRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Mohon isi alamat email"})
		return
	}
	_ = h.authService.RequestPasswordReset(req.Email)
	c.JSON(http.StatusOK, gin.H{"message": "Jika email terdaftar, tautan untuk mengatur ulang kata sandi sudah dikirim. Periksa kotak masuk dan folder spam."})
}

// POST /auth/reset-password: pasang password baru lewat tautan dari email.
func (h *AuthHandler) ResetPassword(c *gin.Context) {
	var req model.ResetPasswordRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Tautan atau kata sandi tidak valid"})
		return
	}
	if err := h.authService.ResetPassword(req.Token, req.Password); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}
	c.JSON(http.StatusOK, gin.H{"message": "Kata sandi berhasil diubah. Silakan masuk dengan kata sandi baru."})
}

// 3. Logout: cabut semua sesi akun (token_version naik) dan hapus cookie.
func (h *AuthHandler) Logout(c *gin.Context) {
	if cookie, err := c.Cookie(middleware.SessionCookie); err == nil {
		if claims, err := middleware.ParseToken(h.cfg, cookie); err == nil {
			if sub, ok := claims["sub"].(float64); ok {
				if err := h.authService.Logout(uint(sub)); err != nil {
					slog.Error("gagal mencabut sesi", "err", err, "user_id", uint(sub))
				}
			}
		}
	}
	middleware.ClearSession(c, h.cfg)
	c.JSON(http.StatusOK, gin.H{"message": "Anda sudah keluar"})
}

// 4. Sesi saat ini untuk frontend: 200 dengan data null bila belum masuk (tamu tidak memicu error 401).
func (h *AuthHandler) Session(c *gin.Context) {
	guest := func() { c.JSON(http.StatusOK, gin.H{"data": nil}) }
	cookie, err := c.Cookie(middleware.SessionCookie)
	if err != nil {
		guest()
		return
	}
	claims, err := middleware.ParseToken(h.cfg, cookie)
	if err != nil || !h.authService.SessionValid(claims) {
		guest()
		return
	}
	sub, ok := claims["sub"].(float64)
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
