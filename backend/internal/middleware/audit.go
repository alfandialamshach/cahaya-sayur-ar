package middleware

import (
	"cahaya-sayur-backend/internal/model"

	"github.com/gin-gonic/gin"
)

// AuditDetailKey: handler boleh mengisi c.Set(AuditDetailKey, "status=SELESAI") agar ikut tercatat.
const AuditDetailKey = "auditDetail"

func clip(s string, n int) string {
	if r := []rune(s); len(r) > n {
		return string(r[:n])
	}
	return s
}

// AuditLog mencatat setiap permintaan TULIS (bukan GET/HEAD/OPTIONS) yang lolos autentikasi, termasuk yang ditolak
// (status 4xx) karena percobaan yang gagal juga penting. Pasang SETELAH middleware auth. save gagal tidak boleh
// menggagalkan permintaan: pemanggil mencatat errornya.
func AuditLog(save func(model.AuditLog)) gin.HandlerFunc {
	return func(c *gin.Context) {
		c.Next()
		if isSafeMethod(c.Request.Method) {
			return
		}
		actor, _ := c.Get("username")
		actorName, _ := actor.(string)
		save(model.AuditLog{
			Actor:  clip(actorName, 100),
			Action: clip(c.Request.Method+" "+c.FullPath(), 200),
			Target: clip(c.Param("id"), 100),
			Detail: clip(c.GetString(AuditDetailKey), 200),
			IP:     clip(c.ClientIP(), 64),
			Status: c.Writer.Status(),
		})
	}
}
