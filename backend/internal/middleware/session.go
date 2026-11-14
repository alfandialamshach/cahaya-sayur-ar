package middleware

import (
	"net/http"
	"time"

	"cahaya-sayur-backend/internal/config"

	"github.com/gin-gonic/gin"
)

const (
	// SessionCookie menyimpan JWT sesi. HttpOnly: tidak terbaca JavaScript, jadi XSS tidak bisa mencurinya.
	SessionCookie = "cs_session"
	// CSRFHeader wajib ada pada request tulis yang memakai cookie. Header kustom memaksa preflight CORS,
	// sehingga situs lain tidak bisa mengirimnya (selain SameSite=Lax pada cookie).
	CSRFHeader = "X-Requested-With"
)

func SetSession(c *gin.Context, cfg *config.Config, token string, maxAge time.Duration) {
	http.SetCookie(c.Writer, &http.Cookie{
		Name:     SessionCookie,
		Value:    token,
		Path:     "/",
		MaxAge:   int(maxAge.Seconds()),
		HttpOnly: true,
		Secure:   !cfg.IsDev(),
		SameSite: http.SameSiteLaxMode,
	})
}

func ClearSession(c *gin.Context, cfg *config.Config) {
	http.SetCookie(c.Writer, &http.Cookie{
		Name:     SessionCookie,
		Path:     "/",
		MaxAge:   -1,
		HttpOnly: true,
		Secure:   !cfg.IsDev(),
		SameSite: http.SameSiteLaxMode,
	})
}
