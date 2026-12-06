package config

import "testing"

func setValidEnv(t *testing.T) {
	t.Helper()
	for k, v := range map[string]string{
		"DB_USER": "u", "DB_PASSWORD": "p", "DB_NAME": "n",
		"JWT_SECRET":             "0123456789abcdef0123456789abcdef",
		"CORS_ALLOWED_ORIGINS":   "http://localhost:3000",
		"ADMIN_DEFAULT_PASSWORD": "password-admin-kuat-123",
		"ADMIN_TOTP_SECRET":      "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ",
	} {
		t.Setenv(k, v)
	}
}

func TestFromEnvValid(t *testing.T) {
	setValidEnv(t)
	if _, err := fromEnv(); err != nil {
		t.Fatal(err)
	}
}

func TestFromEnvRejectsMissingAndWeak(t *testing.T) {
	setValidEnv(t)
	t.Setenv("JWT_SECRET", "pendek")
	if _, err := fromEnv(); err == nil {
		t.Error("JWT_SECRET pendek harus ditolak")
	}
	setValidEnv(t)
	t.Setenv("ADMIN_DEFAULT_PASSWORD", "pendek")
	if _, err := fromEnv(); err == nil {
		t.Error("ADMIN_DEFAULT_PASSWORD pendek harus ditolak")
	}
}

func TestSMTPAndAppBaseURL(t *testing.T) {
	setValidEnv(t)
	cfg, err := fromEnv()
	if err != nil {
		t.Fatal(err)
	}
	if cfg.SMTPHost != "" || cfg.SMTPPort != "587" {
		t.Errorf("SMTP default salah: %q:%q", cfg.SMTPHost, cfg.SMTPPort)
	}
	if cfg.AppBaseURL != "http://localhost:3000" {
		t.Errorf("AppBaseURL harus default ke origin CORS pertama, got %q", cfg.AppBaseURL)
	}

	t.Setenv("APP_BASE_URL", "https://toko.example.com/")
	cfg, _ = fromEnv()
	if cfg.AppBaseURL != "https://toko.example.com" {
		t.Errorf("garis miring akhir harus dibuang, got %q", cfg.AppBaseURL)
	}

	t.Setenv("SMTP_HOST", "smtp.example.com")
	if _, err := fromEnv(); err == nil {
		t.Error("SMTP_HOST tanpa SMTP_FROM yang valid harus ditolak")
	}
	t.Setenv("SMTP_FROM", "Cahaya Sayur <no-reply@example.com>")
	if _, err := fromEnv(); err != nil {
		t.Errorf("SMTP lengkap harus diterima: %v", err)
	}
}

func TestAdminTOTPSecretValidation(t *testing.T) {
	setValidEnv(t)
	t.Setenv("ADMIN_TOTP_SECRET", "")
	if _, err := fromEnv(); err == nil {
		t.Error("TOTP kosong harus ditolak di production (default APP_ENV)")
	}
	t.Setenv("APP_ENV", "development")
	if cfg, err := fromEnv(); err != nil || cfg.AdminTOTPSecret != "" {
		t.Fatalf("TOTP boleh kosong di development: %v", err)
	}
	t.Setenv("APP_ENV", "")
	t.Setenv("ADMIN_TOTP_SECRET", "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ")
	if _, err := fromEnv(); err != nil {
		t.Errorf("kunci base32 sah harus diterima: %v", err)
	}
	for _, bad := range []string{"ABC", "bukan-base32-!!!!!!!!!!!!"} {
		t.Setenv("ADMIN_TOTP_SECRET", bad)
		if _, err := fromEnv(); err == nil {
			t.Errorf("ADMIN_TOTP_SECRET %q harus ditolak", bad)
		}
	}
}
