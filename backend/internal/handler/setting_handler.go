package handler

import (
	"net/http"

	"cahaya-sayur-backend/internal/model"
	"cahaya-sayur-backend/internal/service"

	"github.com/gin-gonic/gin"
)

type SettingHandler struct {
	settingService service.SettingService
}

func NewSettingHandler(settingService service.SettingService) *SettingHandler {
	return &SettingHandler{settingService: settingService}
}

// GET /api/v1/settings/store (Public)
func (h *SettingHandler) GetStoreSettings(c *gin.Context) {
	settings, err := h.settingService.GetStoreSettings()
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal mengambil konfigurasi toko: " + err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{"data": settings})
}

// PUT /api/v1/admin/settings/store (Admin)
func (h *SettingHandler) UpdateStoreSettings(c *gin.Context) {
	var req model.UpdateStoreSettingsRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Format request tidak valid: " + err.Error()})
		return
	}

	settings, err := h.settingService.UpdateStoreSettings(req)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal update status toko: " + err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"message": "Status toko berhasil diperbarui",
		"data":    settings,
	})
}

