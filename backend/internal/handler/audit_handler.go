package handler

import (
	"net/http"
	"strconv"

	"cahaya-sayur-backend/internal/repository"

	"github.com/gin-gonic/gin"
)

type AuditHandler struct{ repo repository.AuditRepository }

func NewAuditHandler(repo repository.AuditRepository) *AuditHandler { return &AuditHandler{repo: repo} }

// GET /api/v1/admin/audit-logs?limit=100 (Admin; terbaru lebih dulu, maksimal 500)
func (h *AuditHandler) List(c *gin.Context) {
	limit, err := strconv.Atoi(c.DefaultQuery("limit", "100"))
	if err != nil || limit < 1 {
		limit = 100
	}
	if limit > 500 {
		limit = 500
	}
	logs, err := h.repo.Recent(limit)
	if err != nil {
		internalError(c, "Gagal mengambil catatan audit", err)
		return
	}
	c.JSON(http.StatusOK, gin.H{"data": logs})
}
