package handler

import (
	"net/http"

	"cahaya-sayur-backend/internal/model"
	"cahaya-sayur-backend/internal/service"

	"github.com/gin-gonic/gin"
)

type PromoHandler struct {
	promoService service.PromoService
}

func NewPromoHandler(promoService service.PromoService) *PromoHandler {
	return &PromoHandler{promoService: promoService}
}

// GET /api/v1/promos (Public active promos list)
func (h *PromoHandler) GetAllPromos(c *gin.Context) {
	promos, err := h.promoService.GetAllPromos()
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal mengambil daftar voucher: " + err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{"data": promos})
}

// POST /api/v1/promos/validate (Public check & calculate discount)
func (h *PromoHandler) ValidatePromo(c *gin.Context) {
	var req model.PromoValidateRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Format request validasi promo tidak valid"})
		return
	}

	res, err := h.promoService.ValidatePromo(req)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{"data": res})
}

// POST /api/v1/admin/promos (Admin create promo)
func (h *PromoHandler) CreatePromo(c *gin.Context) {
	var promo model.PromoCode
	if err := c.ShouldBindJSON(&promo); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Format promo tidak valid: " + err.Error()})
		return
	}

	if err := h.promoService.CreatePromo(&promo); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusCreated, gin.H{
		"message": "Voucher promo berhasil dibuat",
		"data":    promo,
	})
}

// PUT /api/v1/admin/promos/:id (Admin update promo)
func (h *PromoHandler) UpdatePromo(c *gin.Context) {
	id := c.Param("id")
	var promo model.PromoCode
	if err := c.ShouldBindJSON(&promo); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Format promo tidak valid: " + err.Error()})
		return
	}

	promo.ID = id
	if err := h.promoService.UpdatePromo(&promo); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"message": "Voucher promo berhasil diperbarui",
		"data":    promo,
	})
}

// PATCH /api/v1/admin/promos/:id/toggle (Admin toggle promo status)
func (h *PromoHandler) ToggleActive(c *gin.Context) {
	id := c.Param("id")
	if err := h.promoService.ToggleActive(id); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal mengubah status promo: " + err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "Status voucher promo berhasil diubah"})
}

// DELETE /api/v1/admin/promos/:id (Admin delete promo)
func (h *PromoHandler) DeletePromo(c *gin.Context) {
	id := c.Param("id")
	if err := h.promoService.DeletePromo(id); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menghapus promo: " + err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "Voucher promo berhasil dihapus"})
}

