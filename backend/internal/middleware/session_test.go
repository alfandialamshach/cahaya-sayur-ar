package middleware

import (
	"net/http"
	"net/http/httptest"
	"testing"

	"cahaya-sayur-backend/internal/config"

	"github.com/gin-gonic/gin"
	"github.com/golang-jwt/jwt/v5"
)

func sessionRouter(cfg *config.Config) *gin.Engine {
	gin.SetMode(gin.TestMode)
	r := gin.New()
	r.Use(SecurityHeaders(cfg), AuthMiddleware(cfg, nil))
	r.GET("/x", func(c *gin.Context) { c.Status(http.StatusOK) })
	r.POST("/x", func(c *gin.Context) { c.Status(http.StatusOK) })
	return r
}

func sessionToken(t *testing.T, secret string) string {
	t.Helper()
	tok, err := jwt.NewWithClaims(jwt.SigningMethodHS256, jwt.MapClaims{"sub": 1, "role": "customer"}).SignedString([]byte(secret))
	if err != nil {
		t.Fatal(err)
	}
	return tok
}

func TestCookieSessionRequiresCSRFHeaderOnWrites(t *testing.T) {
	cfg := &config.Config{JWTSecret: "0123456789abcdef0123456789abcdef"}
	r := sessionRouter(cfg)
	cookie := &http.Cookie{Name: SessionCookie, Value: sessionToken(t, cfg.JWTSecret)}

	do := func(method string, hdr map[string]string, c *http.Cookie) int {
		req := httptest.NewRequest(method, "/x", nil)
		for k, v := range hdr {
			req.Header.Set(k, v)
		}
		if c != nil {
			req.AddCookie(c)
		}
		w := httptest.NewRecorder()
		r.ServeHTTP(w, req)
		return w.Code
	}

	if got := do(http.MethodGet, nil, cookie); got != http.StatusOK {
		t.Errorf("GET dengan cookie = %d, harus 200", got)
	}
	if got := do(http.MethodPost, nil, cookie); got != http.StatusForbidden {
		t.Errorf("POST cookie tanpa header anti-CSRF = %d, harus 403", got)
	}
	if got := do(http.MethodPost, map[string]string{CSRFHeader: "XMLHttpRequest"}, cookie); got != http.StatusOK {
		t.Errorf("POST cookie + header = %d, harus 200", got)
	}
	if got := do(http.MethodPost, map[string]string{"Authorization": "Bearer " + sessionToken(t, cfg.JWTSecret)}, nil); got != http.StatusOK {
		t.Errorf("POST Bearer = %d, harus 200 (tidak butuh header CSRF)", got)
	}
	if got := do(http.MethodGet, nil, &http.Cookie{Name: SessionCookie, Value: sessionToken(t, "secret-lain-yang-berbeda-0123456789")}); got != http.StatusUnauthorized {
		t.Errorf("cookie bertanda tangan salah = %d, harus 401", got)
	}
	if got := do(http.MethodGet, nil, nil); got != http.StatusUnauthorized {
		t.Errorf("tanpa sesi = %d, harus 401", got)
	}
}

func TestSecurityHeadersAndHSTS(t *testing.T) {
	check := func(env string, wantHSTS bool) {
		cfg := &config.Config{JWTSecret: "0123456789abcdef0123456789abcdef", AppEnv: env}
		req := httptest.NewRequest(http.MethodGet, "/x", nil)
		w := httptest.NewRecorder()
		sessionRouter(cfg).ServeHTTP(w, req) // 401, header tetap dipasang
		h := w.Header()
		if h.Get("X-Content-Type-Options") != "nosniff" || h.Get("X-Frame-Options") != "DENY" || h.Get("Content-Security-Policy") == "" {
			t.Errorf("header keamanan tidak lengkap: %v", h)
		}
		if (h.Get("Strict-Transport-Security") != "") != wantHSTS {
			t.Errorf("env %q: HSTS = %q, want ada=%v", env, h.Get("Strict-Transport-Security"), wantHSTS)
		}
	}
	check("production", true)
	check("development", false)
}
