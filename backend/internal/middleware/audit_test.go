package middleware

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"cahaya-sayur-backend/internal/model"

	"github.com/gin-gonic/gin"
)

func auditRouter(saved *[]model.AuditLog) *gin.Engine {
	gin.SetMode(gin.TestMode)
	r := gin.New()
	g := r.Group("/admin")
	g.Use(func(c *gin.Context) { c.Set("username", "admin"); c.Next() }) // pengganti AuthMiddleware
	g.Use(AuditLog(func(e model.AuditLog) { *saved = append(*saved, e) }))
	g.GET("/orders", func(c *gin.Context) { c.Status(http.StatusOK) })
	g.PATCH("/orders/:id/status", func(c *gin.Context) {
		c.Set(AuditDetailKey, "status=DIBATALKAN")
		c.Status(http.StatusOK)
	})
	g.DELETE("/orders/:id", func(c *gin.Context) { c.Status(http.StatusConflict) })
	return r
}

func TestAuditLogRecordsWritesNotReads(t *testing.T) {
	var saved []model.AuditLog
	r := auditRouter(&saved)
	do := func(method, path string) { r.ServeHTTP(httptest.NewRecorder(), httptest.NewRequest(method, path, nil)) }

	do("GET", "/admin/orders")
	if len(saved) != 0 {
		t.Fatalf("GET tidak boleh dicatat, tercatat %d", len(saved))
	}

	do("PATCH", "/admin/orders/CS-1/status")
	got := saved[0]
	if got.Actor != "admin" || got.Action != "PATCH /admin/orders/:id/status" || got.Target != "CS-1" || got.Detail != "status=DIBATALKAN" || got.Status != 200 || got.IP == "" {
		t.Errorf("catatan salah: %+v", got)
	}

	do("DELETE", "/admin/orders/CS-2") // ditolak (409) tetap dicatat
	if len(saved) != 2 || saved[1].Status != http.StatusConflict || saved[1].Target != "CS-2" {
		t.Errorf("aksi yang ditolak harus ikut tercatat: %+v", saved)
	}
}

func TestAuditLogClipsLongValues(t *testing.T) {
	var saved []model.AuditLog
	r := auditRouter(&saved)
	r.ServeHTTP(httptest.NewRecorder(), httptest.NewRequest("DELETE", "/admin/orders/"+strings.Repeat("x", 500), nil))
	if len(saved[0].Target) != 100 {
		t.Errorf("target harus dipotong ke 100, got %d", len(saved[0].Target))
	}
}
