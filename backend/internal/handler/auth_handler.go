package handler

import (
	"errors"
	"net/http"

	"cahaya-sayur-backend/internal/model"
	"cahaya-sayur-backend/internal/service"

	"github.com/gin-gonic/gin"
)

type AuthHandler struct {
	authService service.AuthService
}

func NewAuthHandler(authService service.AuthService) *AuthHandler {
	return &AuthHandler{authService: authService}
}

// 1. Standar Login Password (Email / Username & Password)
func (h *AuthHandler) Login(c *gin.Context) {
	var req model.LoginRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Format request tidak valid: " + err.Error()})
		return
	}

	res, err := h.authService.Login(req)
	if err != nil {
		c.JSON(http.StatusUnauthorized, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"message": "Login berhasil",
		"data":    res,
	})
}

// 2. Standar Pendaftaran Akun Baru (Register Form)
func (h *AuthHandler) Register(c *gin.Context) {
	var req model.RegisterRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Mohon lengkapi seluruh formulir pendaftaran: " + err.Error()})
		return
	}

	res, err := h.authService.Register(req)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusCreated, gin.H{
		"message": res.Message,
		"data":    res,
	})
}

// 3. Google OAuth untuk Pembeli (Login / Bikin Akun Lewat Google)
func (h *AuthHandler) GoogleLogin(c *gin.Context) {
	var req model.GoogleAuthRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Format Google auth tidak valid: " + err.Error()})
		return
	}

	res, err := h.authService.GoogleAuth(c.Request.Context(), req)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"message": res.Message,
		"data":    res,
	})
}

// 4. Admin Request OTP Telepon / WhatsApp
func (h *AuthHandler) AdminRequestOTP(c *gin.Context) {
	var req model.AdminOTPRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Mohon isi nomor telepon dan PIN keamanan: " + err.Error()})
		return
	}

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
		c.JSON(http.StatusBadRequest, gin.H{"error": "Mohon lengkapi kode OTP: " + err.Error()})
		return
	}

	res, err := h.authService.VerifyAdminOTP(req)
	if err != nil {
		c.JSON(authErrorStatus(err), gin.H{"error": err.Error()})
		return
	}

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

func authErrorStatus(err error) int {
	if errors.Is(err, service.ErrTooManyAttempts) {
		return http.StatusTooManyRequests
	}
	return http.StatusUnauthorized
}
