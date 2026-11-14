package middleware

import (
	"net/http"
	"strings"

	"cahaya-sayur-backend/internal/config"

	"github.com/gin-gonic/gin"
	"github.com/golang-jwt/jwt/v5"
)

// AuthMiddleware memvalidasi token JWT dan menyuntikkan data identitas & hak akses ke gin.Context
// valid (opsional) memeriksa pencabutan sesi; nil = lewati (hanya untuk tes).
func AuthMiddleware(cfg *config.Config, valid func(jwt.MapClaims) bool) gin.HandlerFunc {
	return func(c *gin.Context) {
		tokenString, ok := bearerToken(c)
		if !ok {
			cookie, err := c.Cookie(SessionCookie)
			if err != nil || cookie == "" {
				c.JSON(http.StatusUnauthorized, gin.H{"error": "Sesi tidak ditemukan. Silakan masuk."})
				c.Abort()
				return
			}
			tokenString = cookie
			// Sesi lewat cookie dikirim otomatis oleh browser: request tulis wajib membawa header anti-CSRF.
			if !isSafeMethod(c.Request.Method) && c.GetHeader(CSRFHeader) == "" {
				c.JSON(http.StatusForbidden, gin.H{"error": "Header keamanan permintaan tidak ada"})
				c.Abort()
				return
			}
		}

		token, err := jwt.Parse(tokenString, func(t *jwt.Token) (interface{}, error) {
			if _, ok := t.Method.(*jwt.SigningMethodHMAC); !ok {
				return nil, jwt.ErrSignatureInvalid
			}
			return []byte(cfg.JWTSecret), nil
		})

		if err != nil || !token.Valid {
			c.JSON(http.StatusUnauthorized, gin.H{"error": "Token tidak valid atau telah kedaluwarsa. Silakan masuk kembali."})
			c.Abort()
			return
		}

		claims, ok := token.Claims.(jwt.MapClaims)
		if !ok {
			c.JSON(http.StatusUnauthorized, gin.H{"error": "Klaim token tidak valid"})
			c.Abort()
			return
		}

		if valid != nil && !valid(claims) {
			c.JSON(http.StatusUnauthorized, gin.H{"error": "Sesi sudah berakhir. Silakan masuk kembali."})
			c.Abort()
			return
		}

		c.Set("userID", claims["sub"])
		c.Set("username", claims["username"])
		c.Set("role", claims["role"])
		if phone, exists := claims["phone"]; exists {
			c.Set("phone", phone)
		}
		if email, exists := claims["email"]; exists {
			c.Set("email", email)
		}

		c.Next()
	}
}

// RequireRole membatasi endpoint hanya untuk akun dengan peran (Role) tertentu (RBAC)
func RequireRole(allowedRoles ...string) gin.HandlerFunc {
	return func(c *gin.Context) {
		roleVal, exists := c.Get("role")
		if !exists {
			c.JSON(http.StatusForbidden, gin.H{
				"error": "Akses ditolak: Data peran (role) tidak terdeteksi pada sesi Anda.",
			})
			c.Abort()
			return
		}

		userRole, ok := roleVal.(string)
		if !ok {
			c.JSON(http.StatusForbidden, gin.H{
				"error": "Akses ditolak: Format hak akses tidak valid.",
			})
			c.Abort()
			return
		}

		hasAccess := false
		for _, r := range allowedRoles {
			if strings.EqualFold(userRole, r) {
				hasAccess = true
				break
			}
		}

		if !hasAccess {
			c.JSON(http.StatusForbidden, gin.H{
				"error": "Akses ditolak: Akun Anda tidak memiliki hak akses untuk tindakan ini. Diperlukan peran: " + strings.Join(allowedRoles, " / "),
			})
			c.Abort()
			return
		}

		c.Next()
	}
}

func bearerToken(c *gin.Context) (string, bool) {
	parts := strings.Split(c.GetHeader("Authorization"), " ")
	if len(parts) != 2 || parts[0] != "Bearer" || parts[1] == "" {
		return "", false
	}
	return parts[1], true
}

func isSafeMethod(m string) bool {
	return m == http.MethodGet || m == http.MethodHead || m == http.MethodOptions
}
