package middleware

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/gin-gonic/gin"
)

func do(r *gin.Engine, method, body string) int {
	req := httptest.NewRequest(method, "/x", strings.NewReader(body))
	req.RemoteAddr = "1.2.3.4:5000"
	w := httptest.NewRecorder()
	r.ServeHTTP(w, req)
	return w.Code
}

func TestRateLimit(t *testing.T) {
	gin.SetMode(gin.TestMode)
	r := gin.New()
	r.Use(RateLimit(3, time.Minute))
	r.GET("/x", func(c *gin.Context) { c.Status(http.StatusOK) })

	for i := 0; i < 3; i++ {
		if code := do(r, "GET", ""); code != http.StatusOK {
			t.Fatalf("request %d: want 200, got %d", i+1, code)
		}
	}
	if code := do(r, "GET", ""); code != http.StatusTooManyRequests {
		t.Errorf("request ke-4 harus 429, got %d", code)
	}
}

func TestMaxBody(t *testing.T) {
	gin.SetMode(gin.TestMode)
	r := gin.New()
	r.Use(MaxBody(10))
	r.POST("/x", func(c *gin.Context) {
		var v map[string]any
		if err := c.ShouldBindJSON(&v); err != nil {
			c.Status(http.StatusRequestEntityTooLarge)
			return
		}
		c.Status(http.StatusOK)
	})
	if code := do(r, "POST", `{"a":1}`); code != http.StatusOK {
		t.Errorf("body kecil harus lolos, got %d", code)
	}
	if code := do(r, "POST", `{"a":"`+strings.Repeat("x", 100)+`"}`); code != http.StatusRequestEntityTooLarge {
		t.Errorf("body besar harus ditolak, got %d", code)
	}
}
