package service

import (
	"errors"
	"fmt"
	"testing"
	"time"

	"cahaya-sayur-backend/internal/model"
	"cahaya-sayur-backend/internal/totp"

	"golang.org/x/crypto/bcrypt"
)

const adminPass = "rahasia-admin-123"

func newTestAuthWithAdmin(t *testing.T) (*authService, *time.Time) {
	t.Helper()
	s, repo, clock := newTestAuth()
	hash, _ := bcrypt.GenerateFromPassword([]byte(adminPass), bcrypt.MinCost)
	_ = repo.Create(&model.User{Username: "admin", Password: string(hash), Role: "admin"})
	return s, clock
}

func login(s *authService, user, pass, ip string) error {
	_, err := s.Login(model.LoginRequest{Username: user, Password: pass, ClientIP: ip})
	return err
}

// Akun ada dan akun tidak ada harus dijawab identik pada setiap percobaan, agar akun tidak bisa ditebak.
func TestLoginFailuresLookTheSameForExistingAndUnknownAccounts(t *testing.T) {
	s, _ := newTestAuthWithAdmin(t)
	for i := 0; i < maxLoginFails+3; i++ {
		errA := login(s, "admin", "salah", "1.1.1.1")
		errO := login(s, "tidak-ada", "salah", "2.2.2.2")
		if errA == nil || errO == nil || errA.Error() != errO.Error() {
			t.Fatalf("percobaan %d: ada=%v, tidak ada=%v (harus identik)", i+1, errA, errO)
		}
	}
}

// Penyerang yang mengunci dirinya sendiri tidak boleh mengunci admin yang sah dari IP lain.
func TestAttackerCannotLockOutRealAdminFromAnotherIP(t *testing.T) {
	s, _ := newTestAuthWithAdmin(t)
	for i := 0; i < maxLoginFails; i++ {
		_ = login(s, "admin", "salah", "6.6.6.6")
	}
	if err := login(s, "admin", adminPass, "6.6.6.6"); !errors.Is(err, ErrTooManyAttempts) {
		t.Fatalf("IP penyerang harus terkunci walau password benar, got %v", err)
	}
	if err := login(s, "admin", adminPass, "9.9.9.9"); err != nil {
		t.Fatalf("admin sah dari IP lain harus tetap bisa masuk: %v", err)
	}
}

func TestLoginLockoutEndsAndSuccessResetsCount(t *testing.T) {
	s, clock := newTestAuthWithAdmin(t)
	for i := 0; i < maxLoginFails-1; i++ {
		_ = login(s, "admin", "salah", "1.1.1.1")
	}
	if err := login(s, "admin", adminPass, "1.1.1.1"); err != nil {
		t.Fatal(err)
	}
	for i := 0; i < maxLoginFails-1; i++ { // hitungan di-reset oleh login sukses
		if err := login(s, "admin", "salah", "1.1.1.1"); errors.Is(err, ErrTooManyAttempts) {
			t.Fatal("login sukses harus mereset hitungan gagal")
		}
	}
	_ = login(s, "admin", "salah", "1.1.1.1")
	*clock = clock.Add(loginLockDuration + time.Second)
	if err := login(s, "admin", adminPass, "1.1.1.1"); err != nil {
		t.Fatalf("setelah kunci habis harus bisa masuk: %v", err)
	}
}

// Hitungan kegagalan kedaluwarsa: kegagalan lama tidak menumpuk menjadi kunci.
func TestLoginFailuresExpire(t *testing.T) {
	s, clock := newTestAuthWithAdmin(t)
	for i := 0; i < maxLoginFails-1; i++ {
		_ = login(s, "admin", "salah", "1.1.1.1")
	}
	*clock = clock.Add(loginLockDuration + time.Second)
	for i := 0; i < maxLoginFails-1; i++ {
		if err := login(s, "admin", "salah", "1.1.1.1"); errors.Is(err, ErrTooManyAttempts) {
			t.Fatal("kegagalan lama yang sudah kedaluwarsa tidak boleh ikut dihitung")
		}
	}
}

// Penyerang tidak boleh bisa memenuhi memori dengan akun/IP acak.
func TestLoginFailureTrackingIsBounded(t *testing.T) {
	s, _ := newTestAuthWithAdmin(t)
	var err error
	// Langsung ke pencatat kegagalan: lewat Login tiap percobaan memakan satu bcrypt (20 ribu kali = berpuluh menit).
	for i := 0; i < maxTrackedFails+10 && !errors.Is(err, ErrTooManyAttempts); i++ {
		s.lockMu.Lock()
		err = s.recordLoginFail(fmt.Sprintf("1.1.1.1|akun-%d", i))
		s.lockMu.Unlock()
	}
	if !errors.Is(err, ErrTooManyAttempts) {
		t.Fatal("pelacakan harus berhenti menerima kunci baru di batas maksimum")
	}
	if n := len(s.loginFails) + len(s.lockedUntil); n > maxTrackedFails {
		t.Fatalf("peta tumbuh melewati batas: %d", n)
	}
}

// Login akun yang tidak ada tetap memakan waktu bcrypt, sehingga waktu respons tidak membocorkan akun terdaftar.
func TestLoginForUnknownAccountStillSpendsBcryptTime(t *testing.T) {
	s, _, _ := newTestAuth()
	start := time.Now()
	err := login(s, "tidak-ada@example.com", "apa-saja-123", "1.1.1.1")
	took := time.Since(start)
	if err == nil {
		t.Fatal("akun tidak ada harus ditolak")
	}
	hash, _ := bcrypt.GenerateFromPassword([]byte("x"), bcrypt.DefaultCost)
	ref := time.Now()
	_ = bcrypt.CompareHashAndPassword(hash, []byte("y"))
	one := time.Since(ref)
	if took < one/3 { // dengan perbandingan bcrypt waktunya ≈ satu bcrypt; tanpa itu mendekati 0
		t.Fatalf("login akun tidak ada terlalu cepat (%v vs satu bcrypt %v)", took, one)
	}
}

const adminTOTPSecret = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ" // base32 dari "12345678901234567890" (kunci uji RFC 6238)

func newTestAuthWithAdminTOTP(t *testing.T) (*authService, *time.Time) {
	t.Helper()
	s, repo, clock := newTestAuth()
	s.cfg.AdminTOTPSecret = adminTOTPSecret
	s.totpKey, _ = totp.DecodeSecret(adminTOTPSecret)
	hash, _ := bcrypt.GenerateFromPassword([]byte(adminPass), bcrypt.MinCost)
	_ = repo.Create(&model.User{Username: "admin", Password: string(hash), Role: "admin"})
	_ = repo.Create(&model.User{Username: "budi@example.com", Email: "budi@example.com", Password: string(hash), Role: "customer"})
	return s, clock
}

func loginCode(s *authService, user, pass, code, ip string) error {
	_, err := s.Login(model.LoginRequest{Username: user, Password: pass, Code: code, ClientIP: ip})
	return err
}

func TestAdminLoginRequiresValidTOTPWhenConfigured(t *testing.T) {
	s, clock := newTestAuthWithAdminTOTP(t)
	good := func() string { return totp.At(s.totpKey, clock.Unix()/30) }

	if err := loginCode(s, "admin", adminPass, "", "1.1.1.1"); err == nil {
		t.Error("password benar tanpa kode harus ditolak")
	}
	if err := loginCode(s, "admin", adminPass, "000000", "1.1.1.2"); err == nil {
		t.Error("password benar dengan kode salah harus ditolak")
	}
	if err := loginCode(s, "admin", "salah-salah-1", good(), "1.1.1.3"); err == nil {
		t.Error("kode benar dengan password salah harus ditolak")
	}
	// Pesan galat harus sama agar penyerang tidak tahu bagian mana yang benar.
	e1 := loginCode(s, "admin", adminPass, "000000", "1.1.1.4")
	e2 := loginCode(s, "admin", "salah-salah-1", "000000", "1.1.1.5")
	if e1 == nil || e2 == nil || e1.Error() != e2.Error() {
		t.Errorf("galat harus identik: %v vs %v", e1, e2)
	}
	if err := loginCode(s, "admin", adminPass, good(), "1.1.1.6"); err != nil {
		t.Fatalf("password + kode benar harus masuk: %v", err)
	}
}

func TestTOTPCodeCannotBeReplayedButNextStepWorks(t *testing.T) {
	s, clock := newTestAuthWithAdminTOTP(t)
	code := totp.At(s.totpKey, clock.Unix()/30)
	if err := loginCode(s, "admin", adminPass, code, "2.2.2.1"); err != nil {
		t.Fatal(err)
	}
	if err := loginCode(s, "admin", adminPass, code, "2.2.2.2"); err == nil {
		t.Error("kode yang sama tidak boleh dipakai dua kali (kode yang dilihat orang lain di belakang bahu)")
	}
	*clock = clock.Add(30 * time.Second)
	if err := loginCode(s, "admin", adminPass, totp.At(s.totpKey, clock.Unix()/30), "2.2.2.3"); err != nil {
		t.Errorf("kode langkah berikutnya harus diterima: %v", err)
	}
}

func TestWrongTOTPCountsTowardLockoutAndCustomersNeedNoCode(t *testing.T) {
	s, _ := newTestAuthWithAdminTOTP(t)
	for i := 0; i < maxLoginFails; i++ {
		_ = loginCode(s, "admin", adminPass, "000000", "3.3.3.3")
	}
	if err := loginCode(s, "admin", adminPass, "000000", "3.3.3.3"); !errors.Is(err, ErrTooManyAttempts) {
		t.Errorf("tebakan kode berulang harus mengunci, got %v", err)
	}
	if err := loginCode(s, "budi@example.com", adminPass, "", "3.3.3.4"); err != nil {
		t.Errorf("pembeli tidak butuh kode autentikator: %v", err)
	}
}
