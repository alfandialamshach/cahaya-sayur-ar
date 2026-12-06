package handler

import (
	"errors"
	"log/slog"
	"net/http"

	"cahaya-sayur-backend/internal/repository"
	"cahaya-sayur-backend/internal/service"

	"github.com/gin-gonic/gin"
)

// internalError mencatat detail error di log server dan hanya mengirim pesan generik ke klien.
func internalError(c *gin.Context, msg string, err error) {
	slog.Error(msg, "err", err, "path", c.FullPath(), "request_id", c.GetString("requestID"))
	c.JSON(http.StatusInternalServerError, gin.H{"error": msg})
}

// sessionUserID membaca ID akun dari konteks (diisi AuthMiddleware/OptionalAuth); klaim "sub" berupa angka JSON.
func sessionUserID(c *gin.Context) (uint, bool) {
	v, exists := c.Get("userID")
	if !exists {
		return 0, false
	}
	f, ok := v.(float64)
	if !ok || f <= 0 {
		return 0, false
	}
	return uint(f), true
}

// writeError memetakan error repository ke status HTTP: tidak ada -> 404, alur status salah -> 409, lainnya 500.
func writeError(c *gin.Context, msg string, err error) {
	var transition *repository.InvalidTransitionError
	switch {
	case errors.Is(err, repository.ErrNotFound):
		c.JSON(http.StatusNotFound, gin.H{"error": "Data tidak ditemukan"})
	case errors.Is(err, repository.ErrOrderFinal):
		c.JSON(http.StatusConflict, gin.H{"error": err.Error()})
	case errors.As(err, &transition):
		c.JSON(http.StatusConflict, gin.H{"error": err.Error()})
	default:
		internalError(c, msg, err)
	}
}

// serviceError untuk error service pada create/update: input salah (service.ErrInvalid) -> 400 dengan pesannya,
// ID tidak ada -> 404, selain itu 500 dengan msg generik (detail hanya di log, tidak bocor ke klien).
func serviceError(c *gin.Context, msg string, err error) {
	var inv *service.ErrInvalid
	switch {
	case errors.As(err, &inv):
		c.JSON(http.StatusBadRequest, gin.H{"error": inv.Msg})
	case errors.Is(err, repository.ErrNotFound):
		c.JSON(http.StatusNotFound, gin.H{"error": "Data tidak ditemukan"})
	default:
		internalError(c, msg, err)
	}
}
