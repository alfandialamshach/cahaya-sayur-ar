package middleware

import (
	"net/http"
	"strconv"
	"sync"
	"time"

	"github.com/gin-gonic/gin"
)

// MaxBody membatasi ukuran body request (mencegah payload raksasa).
func MaxBody(limit int64) gin.HandlerFunc {
	return func(c *gin.Context) {
		c.Request.Body = http.MaxBytesReader(c.Writer, c.Request.Body, limit)
		c.Next()
	}
}

type window struct {
	count   int
	resetAt time.Time
}

// RateLimit membatasi jumlah request per IP dalam jendela waktu tetap.
// shortcut: in-memory & per-instance (1 instance backend cukup); pakai Redis bila diskalakan.
func RateLimit(max int, per time.Duration) gin.HandlerFunc {
	var (
		mu      sync.Mutex
		clients = map[string]*window{}
	)
	return func(c *gin.Context) {
		now := time.Now()
		ip := c.ClientIP()

		mu.Lock()
		if len(clients) > 10000 { // buang entri kedaluwarsa agar memori tidak membengkak
			for k, w := range clients {
				if now.After(w.resetAt) {
					delete(clients, k)
				}
			}
		}
		w, ok := clients[ip]
		if !ok || now.After(w.resetAt) {
			w = &window{resetAt: now.Add(per)}
			clients[ip] = w
		}
		w.count++
		limited := w.count > max
		retry := int(w.resetAt.Sub(now).Seconds()) + 1
		mu.Unlock()

		if limited {
			c.Header("Retry-After", strconv.Itoa(retry))
			c.JSON(http.StatusTooManyRequests, gin.H{"error": "Terlalu banyak permintaan. Coba lagi sebentar lagi."})
			c.Abort()
			return
		}
		c.Next()
	}
}
