package handler

import (
	"errors"
	"io"
	"log/slog"
	"net/http"

	"cahaya-sayur-backend/internal/service"

	"github.com/gin-gonic/gin"
)

type PaymentHandler struct {
	svc service.PaymentService
}

func NewPaymentHandler(svc service.PaymentService) *PaymentHandler { return &PaymentHandler{svc: svc} }

// GET /api/v1/payments/methods (Public): apakah pembayaran online aktif.
func (h *PaymentHandler) Methods(c *gin.Context) {
	c.JSON(http.StatusOK, gin.H{"data": gin.H{"doku": h.svc.Enabled()}})
}

// POST /api/v1/orders/:id/pay {"whatsapp": "..."} (Public, wajib nomor WA pemesan)
func (h *PaymentHandler) Pay(c *gin.Context) {
	var req struct {
		WhatsApp string `json:"whatsapp" binding:"required,max=50"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Nomor WhatsApp pemesan wajib diisi."})
		return
	}
	url, err := h.svc.CreatePayment(c.Request.Context(), c.Param("id"), req.WhatsApp)
	if err != nil {
		var invalid *service.ErrInvalid
		if errors.As(err, &invalid) {
			c.JSON(http.StatusBadRequest, gin.H{"error": invalid.Error()})
			return
		}
		slog.Error("doku: gagal membuat sesi bayar", "err", err, "order", c.Param("id"))
		c.JSON(http.StatusBadGateway, gin.H{"error": "Gagal membuka halaman pembayaran. Coba lagi sebentar."})
		return
	}
	c.JSON(http.StatusOK, gin.H{"data": gin.H{"paymentUrl": url}})
}

// POST /api/v1/payments/doku/notify (dipanggil server DOKU; dilindungi signature, bukan sesi).
// Daftarkan URL publiknya di DOKU Back Office; path-nya ikut menjadi bagian signature.
func (h *PaymentHandler) Notify(c *gin.Context) {
	body, err := io.ReadAll(io.LimitReader(c.Request.Body, 1<<20))
	if err != nil {
		c.Status(http.StatusBadRequest)
		return
	}
	switch err := h.svc.HandleNotification(c.Request.Header, c.Request.URL.Path, body); {
	case errors.Is(err, service.ErrBadSignature):
		c.Status(http.StatusUnauthorized)
	case err != nil:
		c.Status(http.StatusInternalServerError)
	default:
		c.JSON(http.StatusOK, gin.H{"status": "ok"})
	}
}
