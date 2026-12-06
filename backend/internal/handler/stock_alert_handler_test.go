package handler

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/gin-gonic/gin"
)

// Rute POST /products/:slug/stock-alert harus bisa hidup berdampingan dengan GET /products/:slug (gin panik bila bentrok).
func TestStockAlertRoutesDisabled(t *testing.T) {
	gin.SetMode(gin.TestMode)
	r := gin.New()
	h := NewStockAlertHandler(nil)
	r.GET("/products/:slug", func(c *gin.Context) { c.Status(http.StatusOK) })
	r.GET("/stock-alerts", h.Enabled)
	r.POST("/products/:slug/stock-alert", h.Subscribe)

	w := httptest.NewRecorder()
	r.ServeHTTP(w, httptest.NewRequest(http.MethodGet, "/stock-alerts", nil))
	if !strings.Contains(w.Body.String(), `"enabled":false`) {
		t.Errorf("tanpa gateway fitur harus mati: %s", w.Body.String())
	}
	w = httptest.NewRecorder()
	r.ServeHTTP(w, httptest.NewRequest(http.MethodPost, "/products/1/stock-alert", strings.NewReader(`{"whatsapp":"081234567890"}`)))
	if w.Code != http.StatusServiceUnavailable {
		t.Errorf("want 503, got %d", w.Code)
	}
}
