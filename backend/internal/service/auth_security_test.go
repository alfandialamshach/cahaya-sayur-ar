package service

import (
	"errors"
	"fmt"
	"testing"
	"time"

	"cahaya-sayur-backend/internal/model"

	"golang.org/x/crypto/bcrypt"
)

// Respons untuk nomor admin dan nomor biasa harus identik pada setiap percobaan, agar penyerang
// tidak bisa mengetahui nomor admin dari perbedaan respons.
func TestPinFailuresLookTheSameForAdminAndOtherNumbers(t *testing.T) {
	s, _, _, _ := newTestAuth(nil)
	const other = "6281200000000"
	for i := 0; i < otpMaxFails+3; i++ {
		_, errA := s.RequestAdminOTP(model.AdminOTPRequest{Phone: adminPhone, PIN: "salah", ClientIP: "1.1.1.1"})
		_, errO := s.RequestAdminOTP(model.AdminOTPRequest{Phone: other, PIN: "salah", ClientIP: "2.2.2.2"})
		if errA == nil || errO == nil || errA.Error() != errO.Error() {
			t.Fatalf("percobaan %d: admin=%v, bukan admin=%v (harus identik)", i+1, errA, errO)
		}
	}
	if _, err := s.RequestAdminOTP(model.AdminOTPRequest{Phone: other, PIN: "salah", ClientIP: "3.3.3.3"}); !errors.Is(err, errAdminInvalid) {
		t.Errorf("IP lain tidak terpengaruh kunci IP sebelumnya, got %v", err)
	}
}

// Penyerang yang mengunci dirinya sendiri tidak boleh mengunci admin yang sah dari IP lain.
func TestAttackerCannotLockOutRealAdminFromAnotherIP(t *testing.T) {
	s, _, _, _ := newTestAuth(nil)
	for i := 0; i < otpMaxFails+1; i++ {
		_, _ = s.RequestAdminOTP(model.AdminOTPRequest{Phone: adminPhone, PIN: "salah", ClientIP: "6.6.6.6"})
	}
	if _, err := s.RequestAdminOTP(model.AdminOTPRequest{Phone: adminPhone, PIN: adminPIN, ClientIP: "6.6.6.6"}); !errors.Is(err, ErrTooManyAttempts) {
		t.Fatalf("IP penyerang harus terkunci, got %v", err)
	}
	if _, err := s.RequestAdminOTP(model.AdminOTPRequest{Phone: adminPhone, PIN: adminPIN, ClientIP: "9.9.9.9"}); err != nil {
		t.Fatalf("admin sah dari IP lain harus tetap bisa masuk: %v", err)
	}
}

// Hitungan kegagalan kedaluwarsa: kegagalan lama tidak menumpuk menjadi kunci.
func TestPinFailuresExpire(t *testing.T) {
	s, _, _, clock := newTestAuth(nil)
	req := model.AdminOTPRequest{Phone: adminPhone, PIN: "salah", ClientIP: "1.1.1.1"}
	for i := 0; i < otpMaxFails-1; i++ {
		_, _ = s.RequestAdminOTP(req)
	}
	*clock = clock.Add(otpLockDuration + time.Second)
	for i := 0; i < otpMaxFails-1; i++ {
		if _, err := s.RequestAdminOTP(req); errors.Is(err, ErrTooManyAttempts) {
			t.Fatal("kegagalan lama yang sudah kedaluwarsa tidak boleh ikut dihitung")
		}
	}
}

// Penyerang tidak boleh bisa memenuhi memori dengan nomor/IP acak.
func TestPinFailureTrackingIsBounded(t *testing.T) {
	s, _, _, _ := newTestAuth(nil)
	var err error
	for i := 0; i < maxTrackedPinFails+10 && !errors.Is(err, ErrTooManyAttempts); i++ {
		_, err = s.RequestAdminOTP(model.AdminOTPRequest{Phone: fmt.Sprintf("628120%07d", i), PIN: "salah", ClientIP: "1.1.1.1"})
	}
	if !errors.Is(err, ErrTooManyAttempts) {
		t.Fatal("pelacakan harus berhenti menerima kunci baru di batas maksimum")
	}
	if n := len(s.pinFails) + len(s.lockedUntil); n > maxTrackedPinFails {
		t.Fatalf("peta tumbuh melewati batas: %d", n)
	}
}

// Login akun yang tidak ada tetap memakan waktu bcrypt, sehingga waktu respons tidak membocorkan akun terdaftar.
func TestLoginForUnknownAccountStillSpendsBcryptTime(t *testing.T) {
	s, _, _, _ := newTestAuth(nil)
	start := time.Now()
	_, err := s.Login(model.LoginRequest{Username: "tidak-ada@example.com", Password: "apa-saja-123"})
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
