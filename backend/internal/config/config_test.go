package config

import "testing"

func setValidEnv(t *testing.T) {
	t.Helper()
	for k, v := range map[string]string{
		"DB_USER": "u", "DB_PASSWORD": "p", "DB_NAME": "n",
		"JWT_SECRET":             "0123456789abcdef0123456789abcdef",
		"CORS_ALLOWED_ORIGINS":   "http://localhost:3000",
		"ADMIN_DEFAULT_PASSWORD": "pw", "ADMIN_OTP_PIN": "246810",
		"ADMIN_ALLOWED_PHONES": "0813-2999-0699",
	} {
		t.Setenv(k, v)
	}
}

func TestFromEnvValid(t *testing.T) {
	setValidEnv(t)
	cfg, err := fromEnv()
	if err != nil {
		t.Fatal(err)
	}
	if cfg.AdminAllowedPhones[0] != "6281329990699" {
		t.Errorf("phone tidak dinormalkan: %v", cfg.AdminAllowedPhones)
	}
}

func TestFromEnvRejectsMissingAndWeak(t *testing.T) {
	setValidEnv(t)
	t.Setenv("JWT_SECRET", "pendek")
	if _, err := fromEnv(); err == nil {
		t.Error("JWT_SECRET pendek harus ditolak")
	}
	setValidEnv(t)
	t.Setenv("ADMIN_OTP_PIN", "")
	if _, err := fromEnv(); err == nil {
		t.Error("ADMIN_OTP_PIN kosong harus ditolak")
	}
}
