package handler

import (
	"log/slog"
	"net/http"

	"github.com/gin-gonic/gin"
)

// internalError mencatat detail error di log server dan hanya mengirim pesan generik ke klien.
func internalError(c *gin.Context, msg string, err error) {
	slog.Error(msg, "err", err, "path", c.FullPath(), "request_id", c.GetString("requestID"))
	c.JSON(http.StatusInternalServerError, gin.H{"error": msg})
}
