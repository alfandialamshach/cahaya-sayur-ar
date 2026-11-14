package handler

import (
	"net/http"
	"time"

	"cahaya-sayur-backend/internal/service"

	"github.com/gin-gonic/gin"
)

type ReportHandler struct {
	reportService service.ReportService
	waService     service.WAService
	ownerNumber   string
}

func NewReportHandler(reportService service.ReportService, waService service.WAService, ownerNumber string) *ReportHandler {
	return &ReportHandler{
		reportService: reportService,
		waService:     waService,
		ownerNumber:   ownerNumber,
	}
}

func (h *ReportHandler) GetDailySummary(c *gin.Context) {
	loc, err := time.LoadLocation("Asia/Jakarta")
	if err != nil {
		loc = time.FixedZone("WIB", 7*3600)
	}

	targetDate := time.Now().In(loc)
	summary, err := h.reportService.GetDailySummary(targetDate)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{
			"success": false,
			"message": "Gagal membuat laporan harian",
		})
		return
	}

	targetPhone := c.DefaultQuery("phone", h.ownerNumber)
	waWebURL := h.waService.GetWhatsAppWebURL(targetPhone, summary.FormattedWAMessage)

	c.JSON(http.StatusOK, gin.H{
		"success": true,
		"data": gin.H{
			"summary":          summary,
			"targetPhone":      targetPhone,
			"whatsAppWebUrl":   waWebURL,
			"messageFormatted": summary.FormattedWAMessage,
		},
	})
}

type SendWARequest struct {
	TargetNumber string `json:"targetNumber"`
	Message      string `json:"message"`
}

func (h *ReportHandler) SendReportWA(c *gin.Context) {
	var req SendWARequest
	_ = c.ShouldBindJSON(&req)

	target := req.TargetNumber
	if target == "" {
		target = h.ownerNumber
	}

	message := req.Message
	if message == "" {
		loc, _ := time.LoadLocation("Asia/Jakarta")
		if loc == nil {
			loc = time.Local
		}
		summary, err := h.reportService.GetDailySummary(time.Now().In(loc))
		if err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{
				"success": false,
				"message": "Gagal membuat laporan harian",
			})
			return
		}
		message = summary.FormattedWAMessage
	}

	success, msg, err := h.waService.SendMessage(target, message)
	if err != nil {
		waWebURL := h.waService.GetWhatsAppWebURL(target, message)
		c.JSON(http.StatusOK, gin.H{
			"success":        false,
			"message":        "Gagal mengirim pesan WhatsApp",
			"whatsAppWebUrl": waWebURL,
		})
		return
	}

	waWebURL := h.waService.GetWhatsAppWebURL(target, message)

	c.JSON(http.StatusOK, gin.H{
		"success":        success,
		"message":        msg,
		"whatsAppWebUrl": waWebURL,
	})
}
