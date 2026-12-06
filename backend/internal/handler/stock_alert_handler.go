package handler

import (
	"net/http"
	"strconv"

	"cahaya-sayur-backend/internal/service"

	"github.com/gin-gonic/gin"
)

type StockAlertHandler struct {
	svc *service.StockAlertService // nil = fitur mati (gateway WA belum diatur)
}

func NewStockAlertHandler(svc *service.StockAlertService) *StockAlertHandler {
	return &StockAlertHandler{svc: svc}
}

// GET /api/v1/stock-alerts (Public): apakah tombol "kabari saya" boleh ditampilkan.
func (h *StockAlertHandler) Enabled(c *gin.Context) {
	c.JSON(http.StatusOK, gin.H{"data": gin.H{"enabled": h.svc != nil}})
}

// POST /api/v1/products/:slug/stock-alert (Public). Parameter berisi ID produk; namanya :slug karena gin
// mewajibkan nama wildcard yang sama dengan rute GET /products/:slug.
func (h *StockAlertHandler) Subscribe(c *gin.Context) {
	if h.svc == nil {
		c.JSON(http.StatusServiceUnavailable, gin.H{"error": "Notifikasi stok belum tersedia"})
		return
	}
	id, err := strconv.ParseUint(c.Param("slug"), 10, 64)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "ID produk tidak valid"})
		return
	}
	var req struct {
		WhatsApp string `json:"whatsapp" binding:"required,max=30"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Nomor WhatsApp wajib diisi"})
		return
	}
	if err := h.svc.Subscribe(uint(id), req.WhatsApp); err != nil {
		serviceError(c, "Gagal menyimpan permintaan", err)
		return
	}
	c.JSON(http.StatusOK, gin.H{"message": "Kami akan mengabari lewat WhatsApp saat stok tersedia lagi"})
}
