package handler

import (
	"errors"
	"log"
	"net/http"

	"cahaya-sayur-backend/internal/model"
	"cahaya-sayur-backend/internal/service"

	"github.com/gin-gonic/gin"
)

type OrderHandler struct {
	orderService service.OrderService
}

func NewOrderHandler(orderService service.OrderService) *OrderHandler {
	return &OrderHandler{orderService: orderService}
}

// POST /api/v1/orders (Public)
func (h *OrderHandler) CreateOrder(c *gin.Context) {
	var req model.CreateOrderRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Format pesanan tidak valid. Periksa kembali data yang diisi."})
		return
	}

	created, err := h.orderService.CreateOrder(req)
	if err != nil {
		var invalid *service.ErrOrderInvalid
		if errors.As(err, &invalid) {
			c.JSON(http.StatusBadRequest, gin.H{"error": invalid.Error()})
			return
		}
		log.Printf("[Order] gagal membuat pesanan: %v", err)
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menyimpan pesanan. Silakan coba lagi."})
		return
	}

	c.JSON(http.StatusCreated, gin.H{
		"message": "Pesanan berhasil dibuat",
		"data":    created,
	})
}

// GET /api/v1/orders/:id?whatsapp=... (Public, wajib nomor WA pemesan)
func (h *OrderHandler) GetOrderByID(c *gin.Context) {
	id := c.Param("id")
	order, err := h.orderService.TrackOrder(id, c.Query("whatsapp"))
	if err != nil || order == nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Pesanan tidak ditemukan"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"data": order})
}

// POST /api/v1/orders/hajatan (Public)
func (h *OrderHandler) CreateHajatanOrder(c *gin.Context) {
	var hajatan model.HajatanOrder
	if err := c.ShouldBindJSON(&hajatan); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Format pesanan hajatan tidak valid: " + err.Error()})
		return
	}

	created, err := h.orderService.CreateHajatanOrder(&hajatan)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	c.JSON(http.StatusCreated, gin.H{
		"message": "Pengajuan pesanan hajatan berhasil dikirim",
		"data":    created,
	})
}

// GET /api/v1/orders/hajatan/:id?whatsapp=... (Public, wajib nomor WA pemesan)
func (h *OrderHandler) GetHajatanOrderByID(c *gin.Context) {
	id := c.Param("id")
	hajatan, err := h.orderService.TrackHajatanOrder(id, c.Query("whatsapp"))
	if err != nil || hajatan == nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Pesanan hajatan tidak ditemukan"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"data": hajatan})
}

// GET /api/v1/admin/orders (Admin)
func (h *OrderHandler) GetAllOrders(c *gin.Context) {
	status := c.Query("status")
	search := c.Query("search")

	orders, err := h.orderService.GetAllOrders(status, search)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal mengambil daftar pesanan: " + err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{"data": orders})
}

// PATCH /api/v1/admin/orders/:id/status (Admin)
func (h *OrderHandler) UpdateOrderStatus(c *gin.Context) {
	id := c.Param("id")
	var req model.UpdateStatusRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Status tidak valid"})
		return
	}

	if err := h.orderService.UpdateOrderStatus(id, req.Status); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal update status: " + err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"message": "Status pesanan berhasil diperbarui",
		"data": gin.H{
			"id":     id,
			"status": req.Status,
		},
	})
}

// DELETE /api/v1/admin/orders/:id (Admin)
func (h *OrderHandler) DeleteOrder(c *gin.Context) {
	id := c.Param("id")
	if err := h.orderService.DeleteOrder(id); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menghapus pesanan: " + err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "Pesanan berhasil dihapus"})
}

// GET /api/v1/admin/orders/hajatan (Admin)
func (h *OrderHandler) GetAllHajatanOrders(c *gin.Context) {
	status := c.Query("status")
	search := c.Query("search")

	orders, err := h.orderService.GetAllHajatanOrders(status, search)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal mengambil daftar hajatan: " + err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{"data": orders})
}

// PATCH /api/v1/admin/orders/hajatan/:id/status (Admin)
func (h *OrderHandler) UpdateHajatanOrderStatus(c *gin.Context) {
	id := c.Param("id")
	var req model.UpdateStatusRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Status tidak valid"})
		return
	}

	if err := h.orderService.UpdateHajatanOrderStatus(id, req.Status); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal update status hajatan: " + err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"message": "Status pesanan hajatan berhasil diperbarui",
		"data": gin.H{
			"id":     id,
			"status": req.Status,
		},
	})
}

// DELETE /api/v1/admin/orders/hajatan/:id (Admin)
func (h *OrderHandler) DeleteHajatanOrder(c *gin.Context) {
	id := c.Param("id")
	if err := h.orderService.DeleteHajatanOrder(id); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal menghapus pesanan hajatan: " + err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{"message": "Pesanan hajatan berhasil dihapus"})
}

// GET /api/v1/admin/customers (Admin)
func (h *OrderHandler) GetCustomerCRM(c *gin.Context) {
	stats, err := h.orderService.GetCustomerStats()
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Gagal mengambil data pelanggan: " + err.Error()})
		return
	}

	c.JSON(http.StatusOK, gin.H{"data": stats})
}
