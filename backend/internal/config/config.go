package config

import (
	"fmt"
	"log"
	"os"
	"strconv"
	"strings"

	"cahaya-sayur-backend/internal/phone"

	"github.com/joho/godotenv"
)

const minJWTSecretLen = 32

type Config struct {
	Port               string
	DBHost             string
	DBPort             string
	DBUser             string
	DBPassword         string
	DBName             string
	DBSSLMode          string
	JWTSecret          string
	JWTExpirationHours int
	CORSAllowedOrigins []string
	AdminDefaultUser   string
	AdminDefaultPass   string
	AdminOTPPin        string
	AdminAllowedPhones []string
	GoogleClientID     string
	TrustedProxies     []string
	OwnerWANumber      string
	WAGatewayURL       string
	WAGatewayToken     string
	AppEnv             string // "development" melonggarkan cookie Secure dan mengizinkan OTP tanpa gateway
	SentryDSN          string
}

// IsDev: true hanya bila APP_ENV=development. Default aman = production.
func (c *Config) IsDev() bool { return c.AppEnv == "development" }

// LoadConfig membaca env. Secret wajib diisi; server berhenti bila kosong/lemah.
func LoadConfig() *Config {
	_ = godotenv.Load()

	cfg, err := fromEnv()
	if err != nil {
		log.Fatalf("[Config] Konfigurasi tidak valid: %v", err)
	}

	log.Printf("[Config] Server config loaded. DB Target: %s@%s:%s/%s", cfg.DBUser, cfg.DBHost, cfg.DBPort, cfg.DBName)
	return cfg
}

func fromEnv() (*Config, error) {
	jwtExpHours, err := strconv.Atoi(getEnv("JWT_EXPIRATION_HOURS", "12"))
	if err != nil {
		jwtExpHours = 12
	}

	cfg := &Config{
		Port:               getEnv("PORT", "8080"),
		DBHost:             getEnv("DB_HOST", "localhost"),
		DBPort:             getEnv("DB_PORT", "5432"),
		DBUser:             getEnv("DB_USER", ""),
		DBPassword:         getEnv("DB_PASSWORD", ""),
		DBName:             getEnv("DB_NAME", ""),
		DBSSLMode:          getEnv("DB_SSLMODE", "disable"),
		JWTSecret:          getEnv("JWT_SECRET", ""),
		JWTExpirationHours: jwtExpHours,
		CORSAllowedOrigins: splitCSV(getEnv("CORS_ALLOWED_ORIGINS", "")),
		AdminDefaultUser:   getEnv("ADMIN_DEFAULT_USERNAME", "admin"),
		AdminDefaultPass:   getEnv("ADMIN_DEFAULT_PASSWORD", ""),
		AdminOTPPin:        getEnv("ADMIN_OTP_PIN", ""),
		GoogleClientID:     getEnv("GOOGLE_CLIENT_ID", ""),
		// Hanya proxy dari jaringan privat/Docker yang dipercaya untuk X-Forwarded-For (anti spoof IP).
		TrustedProxies: splitCSV(getEnv("TRUSTED_PROXIES", "127.0.0.1,::1,172.16.0.0/12,10.0.0.0/8,192.168.0.0/16")),
		OwnerWANumber:  getEnv("OWNER_WA_NUMBER", ""),
		WAGatewayURL:   getEnv("WA_GATEWAY_URL", ""),
		WAGatewayToken: getEnv("WA_GATEWAY_TOKEN", ""),
		AppEnv:         strings.ToLower(getEnv("APP_ENV", "production")),
		SentryDSN:      getEnv("SENTRY_DSN", ""),
	}

	for _, p := range splitCSV(getEnv("ADMIN_ALLOWED_PHONES", "")) {
		if n := phone.Normalize(p); n != "" {
			cfg.AdminAllowedPhones = append(cfg.AdminAllowedPhones, n)
		}
	}

	var missing []string
	for name, val := range map[string]string{
		"DB_USER":                cfg.DBUser,
		"DB_PASSWORD":            cfg.DBPassword,
		"DB_NAME":                cfg.DBName,
		"ADMIN_DEFAULT_PASSWORD": cfg.AdminDefaultPass,
		"ADMIN_OTP_PIN":          cfg.AdminOTPPin,
	} {
		if val == "" {
			missing = append(missing, name)
		}
	}
	if len(cfg.CORSAllowedOrigins) == 0 {
		missing = append(missing, "CORS_ALLOWED_ORIGINS")
	}
	if len(cfg.AdminAllowedPhones) == 0 {
		missing = append(missing, "ADMIN_ALLOWED_PHONES")
	}
	if len(missing) > 0 {
		return nil, fmt.Errorf("env wajib belum diisi: %s", strings.Join(missing, ", "))
	}
	if len(cfg.JWTSecret) < minJWTSecretLen {
		return nil, fmt.Errorf("JWT_SECRET wajib diisi minimal %d karakter acak", minJWTSecretLen)
	}
	return cfg, nil
}

func splitCSV(raw string) []string {
	var out []string
	for _, s := range strings.Split(raw, ",") {
		if s = strings.TrimSpace(s); s != "" {
			out = append(out, s)
		}
	}
	return out
}

func getEnv(key, defaultVal string) string {
	if val, exists := os.LookupEnv(key); exists && val != "" {
		return val
	}
	return defaultVal
}
