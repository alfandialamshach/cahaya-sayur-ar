package service

import (
	"errors"
	"strings"
	"testing"
	"time"

	"cahaya-sayur-backend/internal/model"

	"golang.org/x/crypto/bcrypt"
)

type sentMail struct{ to, subject, body string }

type fakeMailer struct {
	sent []sentMail
	err  error
}

func (m *fakeMailer) Send(to, subject, body string) error {
	m.sent = append(m.sent, sentMail{to, subject, body})
	return m.err
}

func resetFixture(t *testing.T) (*authService, *fakeUserRepo, *fakeMailer, *time.Time) {
	t.Helper()
	s, repo, clock := newTestAuth()
	m := &fakeMailer{}
	s.mailer = m
	hash, _ := bcrypt.GenerateFromPassword([]byte("sandi-lama-123"), bcrypt.MinCost)
	_ = repo.Create(&model.User{Username: "siti@example.com", Email: "siti@example.com", FullName: "Siti", Password: string(hash), Role: "customer"})
	_ = repo.Create(&model.User{Username: "admin", Email: "admin@example.com", Password: string(hash), Role: "admin"})
	return s, repo, m, clock
}

// tokenFromMail mengambil token dari tautan di badan email.
func tokenFromMail(t *testing.T, m *fakeMailer) string {
	t.Helper()
	if len(m.sent) == 0 {
		t.Fatal("tidak ada email terkirim")
	}
	body := m.sent[len(m.sent)-1].body
	i := strings.Index(body, "https://toko.test/reset-password?token=")
	if i < 0 {
		t.Fatalf("tautan reset tidak ada di email: %q", body)
	}
	rest := body[i+len("https://toko.test/reset-password?token="):]
	return strings.Fields(rest)[0]
}

func TestPasswordResetHappyPathRevokesSessionsAndIsSingleUse(t *testing.T) {
	s, _, m, _ := resetFixture(t)
	old, err := s.Login(model.LoginRequest{Username: "siti@example.com", Password: "sandi-lama-123"})
	if err != nil {
		t.Fatal(err)
	}

	if err := s.RequestPasswordReset("  Siti@Example.com "); err != nil {
		t.Fatal(err)
	}
	if len(m.sent) != 1 || m.sent[0].to != "siti@example.com" {
		t.Fatalf("email reset harus terkirim ke akun: %+v", m.sent)
	}
	token := tokenFromMail(t, m)

	if err := s.ResetPassword(token, "sandi-baru-456"); err != nil {
		t.Fatal(err)
	}
	if _, err := s.Login(model.LoginRequest{Username: "siti@example.com", Password: "sandi-lama-123"}); err == nil {
		t.Error("password lama harus tidak berlaku")
	}
	if _, err := s.Login(model.LoginRequest{Username: "siti@example.com", Password: "sandi-baru-456"}); err != nil {
		t.Errorf("password baru harus bisa dipakai: %v", err)
	}
	claims := parseClaims(t, s, old.Token)
	if s.SessionValid(claims) {
		t.Error("sesi lama harus dicabut setelah reset")
	}
	if err := s.ResetPassword(token, "sandi-lain-789"); err == nil {
		t.Error("tautan tidak boleh bisa dipakai dua kali")
	}
}

func TestRequestPasswordResetDoesNotRevealOrMailOthers(t *testing.T) {
	s, _, m, _ := resetFixture(t)
	for _, email := range []string{"tidak-ada@example.com", "admin@example.com", ""} {
		if err := s.RequestPasswordReset(email); err != nil {
			t.Errorf("%q: harus selalu nil, got %v", email, err)
		}
	}
	if len(m.sent) != 0 {
		t.Errorf("email tidak terdaftar dan akun admin tidak boleh menerima email: %+v", m.sent)
	}
}

func TestRequestPasswordResetCooldownPerEmail(t *testing.T) {
	s, _, m, clock := resetFixture(t)
	_ = s.RequestPasswordReset("siti@example.com")
	_ = s.RequestPasswordReset("siti@example.com")
	if len(m.sent) != 1 {
		t.Fatalf("permintaan kedua dalam 1 menit tidak boleh mengirim email lagi, terkirim %d", len(m.sent))
	}
	*clock = clock.Add(resetEmailCooldown + time.Second)
	_ = s.RequestPasswordReset("siti@example.com")
	if len(m.sent) != 2 {
		t.Errorf("setelah cooldown harus bisa kirim lagi, terkirim %d", len(m.sent))
	}
}

func TestRequestPasswordResetMailFailureStillReturnsNil(t *testing.T) {
	s, _, m, _ := resetFixture(t)
	m.err = errors.New("smtp mati")
	if err := s.RequestPasswordReset("siti@example.com"); err != nil {
		t.Errorf("kegagalan SMTP tidak boleh terlihat oleh pemanggil, got %v", err)
	}
}

func TestResetPasswordRejectsBadTokens(t *testing.T) {
	s, repo, m, clock := resetFixture(t)
	_ = s.RequestPasswordReset("siti@example.com")
	good := tokenFromMail(t, m)
	parts := strings.Split(good, ".")

	admin, _ := repo.find(func(u *model.User) bool { return u.Username == "admin" })
	adminToken := s.resetToken(admin) // token sah secara kriptografis, tetapi akun admin

	cases := map[string]string{
		"kosong":             "",
		"bukan format":       "abc",
		"id diganti":         "99." + parts[1] + "." + parts[2],
		"kedaluwarsa diubah": parts[0] + ".9999999999." + parts[2],
		"tanda tangan palsu": parts[0] + "." + parts[1] + "." + strings.Repeat("0", len(parts[2])),
		"akun admin":         adminToken,
	}
	for name, tok := range cases {
		if err := s.ResetPassword(tok, "sandi-baru-456"); !errors.Is(err, errResetInvalid) {
			t.Errorf("%s: harus ditolak, got %v", name, err)
		}
	}

	*clock = clock.Add(resetTokenTTL + time.Second)
	if err := s.ResetPassword(good, "sandi-baru-456"); !errors.Is(err, errResetInvalid) {
		t.Errorf("token kedaluwarsa harus ditolak, got %v", err)
	}
}

func TestResetPasswordValidatesNewPassword(t *testing.T) {
	s, _, m, _ := resetFixture(t)
	_ = s.RequestPasswordReset("siti@example.com")
	token := tokenFromMail(t, m)
	if err := s.ResetPassword(token, "pendek"); err == nil || errors.Is(err, errResetInvalid) {
		t.Errorf("password pendek harus ditolak dengan pesan password, got %v", err)
	}
	if err := s.ResetPassword(token, strings.Repeat("a", 73)); err == nil {
		t.Error("password >72 byte harus ditolak")
	}
	// Token tetap sah setelah salah isi password (belum dipakai).
	if err := s.ResetPassword(token, "sandi-baru-456"); err != nil {
		t.Errorf("token harus masih sah setelah validasi gagal: %v", err)
	}
}

func TestResetWorksForAccountWithoutPassword(t *testing.T) {
	// Pembeli lama yang dulu mendaftar lewat Google tidak punya password; reset harus memulihkan akun mereka.
	s, repo, m, _ := newResetFixtureNoPassword(t)
	_ = repo
	if err := s.RequestPasswordReset("gina@example.com"); err != nil {
		t.Fatal(err)
	}
	if err := s.ResetPassword(tokenFromMail(t, m), "sandi-baru-456"); err != nil {
		t.Fatal(err)
	}
	if _, err := s.Login(model.LoginRequest{Username: "gina@example.com", Password: "sandi-baru-456"}); err != nil {
		t.Errorf("login dengan password baru harus berhasil: %v", err)
	}
}

func newResetFixtureNoPassword(t *testing.T) (*authService, *fakeUserRepo, *fakeMailer, *time.Time) {
	t.Helper()
	s, repo, clock := newTestAuth()
	m := &fakeMailer{}
	s.mailer = m
	_ = repo.Create(&model.User{Username: "gina@example.com", Email: "gina@example.com", FullName: "Gina", Role: "customer"})
	return s, repo, m, clock
}
