package config

import (
	"log"
	"os"
	"strconv"
	"strings"

	"github.com/joho/godotenv"
)

type Config struct {
	Port                string
	DBHost              string
	DBPort              string
	DBUser              string
	DBPassword          string
	DBName              string
	DBSSLMode           string
	JWTSecret           string
	JWTExpirationHours  int
	CORSAllowedOrigins  []string
	AdminDefaultUser    string
	AdminDefaultPass    string
	OwnerWANumber       string
	WAGatewayURL        string
	WAGatewayToken      string
}

func LoadConfig() *Config {
	_ = godotenv.Load()

	port := getEnv("PORT", "8080")
	dbHost := getEnv("DB_HOST", "localhost")
	dbPort := getEnv("DB_PORT", "5432")
	dbUser := getEnv("DB_USER", "cahaya_admin")
	dbPass := getEnv("DB_PASSWORD", "cahayasegar2026")
	dbName := getEnv("DB_NAME", "cahaya_sayur_db")
	dbSSL := getEnv("DB_SSLMODE", "disable")

	jwtSecret := getEnv("JWT_SECRET", "cahaya-sayur-secret-key-super-aman-2026")
	jwtExpHours, err := strconv.Atoi(getEnv("JWT_EXPIRATION_HOURS", "72"))
	if err != nil {
		jwtExpHours = 72
	}

	corsRaw := getEnv("CORS_ALLOWED_ORIGINS", "http://localhost:3000,http://127.0.0.1:3000")
	corsOrigins := strings.Split(corsRaw, ",")
	for i := range corsOrigins {
		corsOrigins[i] = strings.TrimSpace(corsOrigins[i])
	}

	adminUser := getEnv("ADMIN_DEFAULT_USERNAME", "admin")
	adminPass := getEnv("ADMIN_DEFAULT_PASSWORD", "admin123")
	ownerWA := getEnv("OWNER_WA_NUMBER", "0813-2999-0699")
	waGatewayURL := getEnv("WA_GATEWAY_URL", "")
	waGatewayToken := getEnv("WA_GATEWAY_TOKEN", "")

	log.Printf("[Config] Server config loaded. DB Target: %s@%s:%s/%s | Owner WA: %s", dbUser, dbHost, dbPort, dbName, ownerWA)

	return &Config{
		Port:               port,
		DBHost:             dbHost,
		DBPort:             dbPort,
		DBUser:             dbUser,
		DBPassword:         dbPass,
		DBName:             dbName,
		DBSSLMode:          dbSSL,
		JWTSecret:          jwtSecret,
		JWTExpirationHours: jwtExpHours,
		CORSAllowedOrigins: corsOrigins,
		AdminDefaultUser:   adminUser,
		AdminDefaultPass:   adminPass,
		OwnerWANumber:      ownerWA,
		WAGatewayURL:       waGatewayURL,
		WAGatewayToken:     waGatewayToken,
	}
}

func getEnv(key, defaultVal string) string {
	if val, exists := os.LookupEnv(key); exists && val != "" {
		return val
	}
	return defaultVal
}

