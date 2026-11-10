package handler

import (
	"net/http"
	"strconv"

	"cahaya-sayur-backend/internal/model"
	"cahaya-sayur-backend/internal/service"

	"github.com/gin-gonic/gin"
)

type PartnerHandler struct {
	partnerService service.PartnerService
}

func NewPartnerHandler(partnerService service.PartnerService) *PartnerHandler {
	return &PartnerHandler{partnerService: partnerService}
}

// GET /api/v1/partners (Public)
func (h *PartnerHandler) GetAllPartners(c *gin.Context) {
	partners, err := h.partnerService.GetAllPartners()
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal mengambil daftar mitra: " + err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{"data": partners})
}

// POST /api/v1/admin/partners (Admin)
func (h *PartnerHandler) CreatePartner(c *gin.Context) {
	var partner model.Partner
	if err := c.ShouldBindJSON(&partner); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Format data mitra tidak valid: " + err.Error()})
		return
	}

	if err := h.partnerService.CreatePartner(&partner); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusCreated, gin.H{
		"message": "Mitra berhasil ditambahkan",
		"data":    partner,
	})
}

// PUT /api/v1/admin/partners/:id (Admin)
func (h *PartnerHandler) UpdatePartner(c *gin.Context) {
	idParam := c.Param("id")
	id, err := strconv.Atoi(idParam)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "ID mitra tidak valid"})
		return
	}

	var partner model.Partner
	if err := c.ShouldBindJSON(&partner); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Format data mitra tidak valid: " + err.Error()})
		return
	}

	partner.ID = uint(id)
	if err := h.partnerService.UpdatePartner(&partner); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"message": "Mitra berhasil diperbarui",
		"data":    partner,
	})
}

// DELETE /api/v1/admin/partners/:id (Admin)
func (h *PartnerHandler) DeletePartner(c *gin.Context) {
	idParam := c.Param("id")
	id, err := strconv.Atoi(idParam)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "ID mitra tidak valid"})
		return
	}

	if err := h.partnerService.DeletePartner(uint(id)); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menghapus mitra: " + err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "Mitra berhasil dihapus"})
}

