package middleware

import (
	"errors"
	"net/http"
	"strings"

	"cahaya-sayur-backend/internal/config"

	"github.com/gin-gonic/gin"
	"github.com/golang-jwt/jwt/v5"
)

// ParseToken memverifikasi tanda tangan (hanya HMAC) dan masa berlaku JWT sesi, lalu mengembalikan klaimnya.
// Satu-satunya tempat token sesi dibaca; middleware dan handler memakainya.
func ParseToken(cfg *config.Config, tokenString string) (jwt.MapClaims, error) {
	token, err := jwt.Parse(tokenString, func(t *jwt.Token) (any, error) {
		if _, ok := t.Method.(*jwt.SigningMethodHMAC); !ok {
			return nil, jwt.ErrSignatureInvalid
		}
		return []byte(cfg.JWTSecret), nil
	})
	if err != nil || !token.Valid {
		return nil, errors.New("token tidak valid")
	}
	claims, ok := token.Claims.(jwt.MapClaims)
	if !ok {
		return nil, errors.New("klaim token tidak valid")
	}
	return claims, nil
}

// authenticate memeriksa sesi (header Bearer atau cookie) dan mengembalikan klaimnya.
// Bila gagal, status HTTP != 0 dan pesan untuk klien diisi. valid (opsional) memeriksa pencabutan sesi.
func authenticate(c *gin.Context, cfg *config.Config, valid func(jwt.MapClaims) bool) (jwt.MapClaims, int, string) {
	tokenString, ok := bearerToken(c)
	if !ok {
		cookie, err := c.Cookie(SessionCookie)
		if err != nil || cookie == "" {
			return nil, http.StatusUnauthorized, "Sesi tidak ditemukan. Silakan masuk."
		}
		tokenString = cookie
		// Sesi lewat cookie dikirim otomatis oleh browser: request tulis wajib membawa header anti-CSRF.
		if !isSafeMethod(c.Request.Method) && c.GetHeader(CSRFHeader) == "" {
			return nil, http.StatusForbidden, "Header keamanan permintaan tidak ada"
		}
	}

	claims, err := ParseToken(cfg, tokenString)
	if err != nil {
		return nil, http.StatusUnauthorized, "Token tidak valid atau telah kedaluwarsa. Silakan masuk kembali."
	}
	if valid != nil && !valid(claims) {
		return nil, http.StatusUnauthorized, "Sesi sudah berakhir. Silakan masuk kembali."
	}
	return claims, 0, ""
}

func setIdentity(c *gin.Context, claims jwt.MapClaims) {
	c.Set("userID", claims["sub"])
	c.Set("username", claims["username"])
	c.Set("role", claims["role"])
	if phone, exists := claims["phone"]; exists {
		c.Set("phone", phone)
	}
	if email, exists := claims["email"]; exists {
		c.Set("email", email)
	}
}

// AuthMiddleware memvalidasi token JWT dan menyuntikkan data identitas & hak akses ke gin.Context.
// valid (opsional) memeriksa pencabutan sesi; nil = lewati (hanya untuk tes).
func AuthMiddleware(cfg *config.Config, valid func(jwt.MapClaims) bool) gin.HandlerFunc {
	return func(c *gin.Context) {
		claims, status, msg := authenticate(c, cfg, valid)
		if status != 0 {
			c.JSON(status, gin.H{"error": msg})
			c.Abort()
			return
		}
		setIdentity(c, claims)
		c.Next()
	}
}

// OptionalAuth mengisi identitas bila ada sesi yang sah, dan membiarkan request lanjut sebagai tamu bila tidak.
func OptionalAuth(cfg *config.Config, valid func(jwt.MapClaims) bool) gin.HandlerFunc {
	return func(c *gin.Context) {
		if claims, status, _ := authenticate(c, cfg, valid); status == 0 {
			setIdentity(c, claims)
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
