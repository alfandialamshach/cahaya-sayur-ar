package config

import (
	"fmt"
	"log"
	"net/mail"
	"os"
	"strconv"
	"strings"

	"github.com/joho/godotenv"

	"cahaya-sayur-backend/internal/totp"
)

const (
	minJWTSecretLen     = 32
	minAdminPasswordLen = 12 // faktor pertama login admin (kedua: TOTP, wajib di production)
)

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
	AdminTOTPSecret    string // base32; kosong = login admin hanya dengan password
	TrustedProxies     []string
	OwnerWANumber      string
	WAGatewayURL       string
	WAGatewayToken     string
	AppEnv             string // "development" melonggarkan cookie Secure
	SentryDSN          string

	// Email (SMTP) untuk reset password. SMTPHost kosong = email nonaktif.
	SMTPHost     string
	SMTPPort     string
	SMTPUser     string
	SMTPPassword string
	SMTPFrom     string
	AppBaseURL   string // alamat situs untuk tautan di email; default origin CORS pertama

	// DOKU Checkout. Client ID/Secret kosong = pembayaran online nonaktif.
	DokuClientID  string
	DokuSecretKey string
	DokuBaseURL   string // default sandbox; produksi: https://api.doku.com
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
		AdminTOTPSecret:    getEnv("ADMIN_TOTP_SECRET", ""),
		// Hanya proxy dari jaringan privat/Docker yang dipercaya untuk X-Forwarded-For (anti spoof IP).
		TrustedProxies: splitCSV(getEnv("TRUSTED_PROXIES", "127.0.0.1,::1,172.16.0.0/12,10.0.0.0/8,192.168.0.0/16")),
		OwnerWANumber:  getEnv("OWNER_WA_NUMBER", ""),
		WAGatewayURL:   getEnv("WA_GATEWAY_URL", ""),
		WAGatewayToken: getEnv("WA_GATEWAY_TOKEN", ""),
		AppEnv:         strings.ToLower(getEnv("APP_ENV", "production")),
		SentryDSN:      getEnv("SENTRY_DSN", ""),
		SMTPHost:       getEnv("SMTP_HOST", ""),
		SMTPPort:       getEnv("SMTP_PORT", "587"),
		SMTPUser:       getEnv("SMTP_USER", ""),
		SMTPPassword:   getEnv("SMTP_PASSWORD", ""),
		SMTPFrom:       getEnv("SMTP_FROM", ""),

		DokuClientID:  getEnv("DOKU_CLIENT_ID", ""),
		DokuSecretKey: getEnv("DOKU_SECRET_KEY", ""),
		DokuBaseURL:   strings.TrimRight(getEnv("DOKU_BASE_URL", "https://api-sandbox.doku.com"), "/"),
	}
	cfg.AppBaseURL = strings.TrimRight(getEnv("APP_BASE_URL", firstOrEmpty(cfg.CORSAllowedOrigins)), "/")

	var missing []string
	for name, val := range map[string]string{
		"DB_USER":                cfg.DBUser,
		"DB_PASSWORD":            cfg.DBPassword,
		"DB_NAME":                cfg.DBName,
		"ADMIN_DEFAULT_PASSWORD": cfg.AdminDefaultPass,
	} {
		if val == "" {
			missing = append(missing, name)
		}
	}
	if len(cfg.CORSAllowedOrigins) == 0 {
		missing = append(missing, "CORS_ALLOWED_ORIGINS")
	}
	if len(missing) > 0 {
		return nil, fmt.Errorf("env wajib belum diisi: %s", strings.Join(missing, ", "))
	}
	if cfg.SMTPHost != "" {
		if _, err := mail.ParseAddress(cfg.SMTPFrom); err != nil {
			return nil, fmt.Errorf("SMTP_FROM wajib diisi alamat email yang valid bila SMTP_HOST diisi")
		}
	}
	if (cfg.DokuClientID == "") != (cfg.DokuSecretKey == "") {
		return nil, fmt.Errorf("DOKU_CLIENT_ID dan DOKU_SECRET_KEY harus diisi bersamaan")
	}
	if cfg.DokuClientID != "" && !strings.HasPrefix(cfg.DokuBaseURL, "https://") {
		return nil, fmt.Errorf("DOKU_BASE_URL wajib https://")
	}
	if cfg.AdminTOTPSecret != "" {
		if _, err := totp.DecodeSecret(cfg.AdminTOTPSecret); err != nil {
			return nil, fmt.Errorf("ADMIN_TOTP_SECRET tidak valid: %v", err)
		}
	} else if !cfg.IsDev() {
		// Produksi: password bocor saja tidak boleh cukup untuk membuka panel admin.
		return nil, fmt.Errorf("ADMIN_TOTP_SECRET wajib diisi di production (kode autentikator admin, lihat DEPLOYMENT_VPS.md)")
	}
	if len(cfg.AdminDefaultPass) < minAdminPasswordLen {
		return nil, fmt.Errorf("ADMIN_DEFAULT_PASSWORD wajib minimal %d karakter", minAdminPasswordLen)
	}
	if len(cfg.JWTSecret) < minJWTSecretLen {
		return nil, fmt.Errorf("JWT_SECRET wajib diisi minimal %d karakter acak", minJWTSecretLen)
	}
	return cfg, nil
}

func firstOrEmpty(list []string) string {
	if len(list) == 0 {
		return ""
	}
	return list[0]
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
