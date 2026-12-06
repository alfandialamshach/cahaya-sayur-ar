package handler

import (
	"net/http"
	"strconv"

	"cahaya-sayur-backend/internal/model"
	"cahaya-sayur-backend/internal/service"

	"github.com/gin-gonic/gin"
)

type SubscriptionHandler struct {
	svc *service.SubscriptionService // nil = fitur mati (gateway WA belum diatur)
}

func NewSubscriptionHandler(svc *service.SubscriptionService) *SubscriptionHandler {
	return &SubscriptionHandler{svc: svc}
}

// subscriptionContext mengambil akun dan memastikan fitur aktif; false = respons sudah ditulis.
func (h *SubscriptionHandler) subscriptionContext(c *gin.Context) (uint, bool) {
	uid, ok := sessionUserID(c)
	if !ok {
		c.JSON(http.StatusUnauthorized, gin.H{"error": "Sesi tidak valid"})
		return 0, false
	}
	if h.svc == nil {
		c.JSON(http.StatusServiceUnavailable, gin.H{"error": "Langganan belum tersedia"})
		return 0, false
	}
	return uid, true
}

func pathID(c *gin.Context) (uint, bool) {
	id, err := strconv.ParseUint(c.Param("id"), 10, 64)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "ID tidak valid"})
		return 0, false
	}
	return uint(id), true
}

// GET /api/v1/account/subscriptions: enabled=false bila fitur mati (frontend menyembunyikan tombolnya).
func (h *SubscriptionHandler) List(c *gin.Context) {
	if h.svc == nil {
		c.JSON(http.StatusOK, gin.H{"data": gin.H{"enabled": false, "items": []model.Subscription{}}})
		return
	}
	uid, ok := h.subscriptionContext(c)
	if !ok {
		return
	}
	items, err := h.svc.List(uid)
	if err != nil {
		internalError(c, "Gagal mengambil langganan", err)
		return
	}
	c.JSON(http.StatusOK, gin.H{"data": gin.H{"enabled": true, "items": items}})
}

// POST /api/v1/account/subscriptions
func (h *SubscriptionHandler) Create(c *gin.Context) {
	uid, ok := h.subscriptionContext(c)
	if !ok {
		return
	}
	var req struct {
		OrderID string `json:"orderId" binding:"required,max=50"`
		Weekday *int   `json:"weekday" binding:"required"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Pesanan dan hari antar wajib diisi"})
		return
	}
	sub, err := h.svc.Create(uid, req.OrderID, *req.Weekday)
	if err != nil {
		serviceError(c, "Gagal membuat langganan", err)
		return
	}
	c.JSON(http.StatusCreated, gin.H{"data": sub})
}

// PATCH /api/v1/account/subscriptions/:id {active}
func (h *SubscriptionHandler) SetActive(c *gin.Context) {
	uid, ok := h.subscriptionContext(c)
	if !ok {
		return
	}
	id, ok := pathID(c)
	if !ok {
		return
	}
	var req struct {
		Active *bool `json:"active" binding:"required"`
	}
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Status langganan wajib diisi"})
		return
	}
	if err := h.svc.SetActive(uid, id, *req.Active); err != nil {
		serviceError(c, "Gagal mengubah langganan", err)
		return
	}
	c.JSON(http.StatusOK, gin.H{"message": "Langganan diperbarui"})
}

// DELETE /api/v1/account/subscriptions/:id
func (h *SubscriptionHandler) Delete(c *gin.Context) {
	uid, ok := h.subscriptionContext(c)
	if !ok {
		return
	}
	id, ok := pathID(c)
	if !ok {
		return
	}
	if err := h.svc.Delete(uid, id); err != nil {
		serviceError(c, "Gagal menghapus langganan", err)
		return
	}
	c.JSON(http.StatusOK, gin.H{"message": "Langganan dihapus"})
}
