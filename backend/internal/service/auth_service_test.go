package service

import (
	"context"
	"errors"
	"testing"
	"time"

	"cahaya-sayur-backend/internal/config"
	"cahaya-sayur-backend/internal/model"

	"golang.org/x/crypto/bcrypt"
)

type fakeUserRepo struct {
	users  []*model.User
	nextID uint
}

func (r *fakeUserRepo) find(pred func(*model.User) bool) (*model.User, error) {
	for _, u := range r.users {
		if pred(u) {
			return u, nil
		}
	}
	return nil, errors.New("not found")
}
func (r *fakeUserRepo) FindByUsername(v string) (*model.User, error) {
	return r.find(func(u *model.User) bool { return u.Username == v })
}
func (r *fakeUserRepo) FindByID(id uint) (*model.User, error) {
	return r.find(func(u *model.User) bool { return u.ID == id })
}
func (r *fakeUserRepo) FindByGoogleID(v string) (*model.User, error) {
	return r.find(func(u *model.User) bool { return u.GoogleID != "" && u.GoogleID == v })
}
func (r *fakeUserRepo) FindByEmail(v string) (*model.User, error) {
	return r.find(func(u *model.User) bool { return u.Email == v })
}
func (r *fakeUserRepo) FindByPhone(v string) (*model.User, error) {
	return r.find(func(u *model.User) bool { return u.Phone == v })
}
func (r *fakeUserRepo) FindByUsernameOrEmail(v string) (*model.User, error) {
	return r.find(func(u *model.User) bool { return u.Username == v || u.Email == v })
}
func (r *fakeUserRepo) Create(u *model.User) error {
	r.nextID++
	u.ID = r.nextID
	r.users = append(r.users, u)
	return nil
}
func (r *fakeUserRepo) Update(*model.User) error { return nil }
func (r *fakeUserRepo) BumpTokenVersion(id uint) error {
	u, err := r.FindByID(id)
	if err != nil {
		return err
	}
	u.TokenVersion++
	return nil
}

type fakeWA struct{ sent []string }

func (w *fakeWA) SendMessage(_, msg string) (bool, string, error) {
	w.sent = append(w.sent, msg)
	return true, "", nil
}
func (w *fakeWA) GetWhatsAppWebURL(string, string) string { return "" }

type fakeGoogle struct {
	id  *GoogleIdentity
	err error
}

func (g fakeGoogle) Verify(context.Context, string) (*GoogleIdentity, error) { return g.id, g.err }

const (
	adminPhone = "6281329990699"
	adminPIN   = "246810"
)

func newTestAuth(google GoogleVerifier) (*authService, *fakeUserRepo, *fakeWA, *time.Time) {
	cfg := &config.Config{
		JWTSecret:          "0123456789abcdef0123456789abcdef",
		JWTExpirationHours: 1,
		AdminDefaultUser:   "admin",
		AdminOTPPin:        adminPIN,
		AdminAllowedPhones: []string{adminPhone},
		WAGatewayURL:       "http://wa.test",
	}
	repo := &fakeUserRepo{}
	wa := &fakeWA{}
	svc := NewAuthService(repo, cfg, wa, google).(*authService)
	clock := time.Now()
	svc.now = func() time.Time { return clock }
	return svc, repo, wa, &clock
}

// lastOTP mengambil kode dari store (tes satu paket boleh membaca state internal).
func lastOTP(s *authService) string { return s.otpStore[adminPhone].code }

func TestAdminOTPHappyPath(t *testing.T) {
	s, _, wa, _ := newTestAuth(nil)
	msg, err := s.RequestAdminOTP(model.AdminOTPRequest{Phone: "0813-2999-0699", PIN: adminPIN})
	if err != nil {
		t.Fatal(err)
	}
	code := lastOTP(s)
	if len(wa.sent) != 1 || len(code) != 6 {
		t.Fatalf("OTP harus terkirim via WA, sent=%d code=%q", len(wa.sent), code)
	}
	if msg == "" || contains(msg, code) {
		t.Errorf("pesan respons tidak boleh memuat kode: %q", msg)
	}
	res, err := s.VerifyAdminOTP(model.AdminVerifyOTPRequest{Phone: adminPhone, OTPCode: code})
	if err != nil || res.Token == "" || res.User.Role != "admin" {
		t.Fatalf("verifikasi harus sukses: %v", err)
	}
	if _, err := s.VerifyAdminOTP(model.AdminVerifyOTPRequest{Phone: adminPhone, OTPCode: code}); err == nil {
		t.Error("OTP tidak boleh bisa dipakai dua kali")
	}
}

func contains(s, sub string) bool {
	for i := 0; i+len(sub) <= len(s); i++ {
		if s[i:i+len(sub)] == sub {
			return true
		}
	}
	return false
}

func TestAdminOTPRejectsBadPinAndUnknownPhone(t *testing.T) {
	s, _, wa, _ := newTestAuth(nil)
	if _, err := s.RequestAdminOTP(model.AdminOTPRequest{Phone: adminPhone, PIN: "1234"}); err == nil {
		t.Error("PIN salah harus ditolak")
	}
	if _, err := s.RequestAdminOTP(model.AdminOTPRequest{Phone: "081200000000", PIN: adminPIN}); err == nil {
		t.Error("nomor di luar daftar harus ditolak")
	}
	if _, err := s.RequestAdminOTP(model.AdminOTPRequest{Phone: adminPhone, PIN: "admin123"}); err == nil {
		t.Error("PIN lama admin123 harus ditolak")
	}
	if len(wa.sent) != 0 {
		t.Error("tidak boleh ada OTP terkirim")
	}
}

func TestAdminOTPLockoutAfterWrongCodes(t *testing.T) {
	s, _, _, clock := newTestAuth(nil)
	if _, err := s.RequestAdminOTP(model.AdminOTPRequest{Phone: adminPhone, PIN: adminPIN}); err != nil {
		t.Fatal(err)
	}
	code := lastOTP(s)
	var err error
	for i := 0; i < otpMaxFails; i++ {
		_, err = s.VerifyAdminOTP(model.AdminVerifyOTPRequest{Phone: adminPhone, OTPCode: "000000"})
	}
	if !errors.Is(err, ErrTooManyAttempts) {
		t.Fatalf("harus terkunci setelah %d kegagalan, got %v", otpMaxFails, err)
	}
	// Kode benar pun ditolak saat terkunci.
	if _, err := s.VerifyAdminOTP(model.AdminVerifyOTPRequest{Phone: adminPhone, OTPCode: code}); !errors.Is(err, ErrTooManyAttempts) {
		t.Errorf("harus tetap terkunci, got %v", err)
	}
	*clock = clock.Add(otpLockDuration + time.Second)
	if _, err := s.RequestAdminOTP(model.AdminOTPRequest{Phone: adminPhone, PIN: adminPIN}); err != nil {
		t.Errorf("setelah kunci habis harus bisa minta OTP lagi: %v", err)
	}
}

func TestAdminOTPPinLockout(t *testing.T) {
	s, _, _, _ := newTestAuth(nil)
	var err error
	for i := 0; i < otpMaxFails; i++ {
		_, err = s.RequestAdminOTP(model.AdminOTPRequest{Phone: adminPhone, PIN: "000000"})
	}
	if _, err = s.RequestAdminOTP(model.AdminOTPRequest{Phone: adminPhone, PIN: adminPIN}); !errors.Is(err, ErrTooManyAttempts) {
		t.Errorf("PIN salah berulang harus mengunci, got %v", err)
	}
}

func TestAdminOTPExpiryAndResendCooldown(t *testing.T) {
	s, _, _, clock := newTestAuth(nil)
	req := model.AdminOTPRequest{Phone: adminPhone, PIN: adminPIN}
	if _, err := s.RequestAdminOTP(req); err != nil {
		t.Fatal(err)
	}
	if _, err := s.RequestAdminOTP(req); err == nil {
		t.Error("permintaan ulang < 1 menit harus ditolak")
	}
	code := lastOTP(s)
	*clock = clock.Add(otpTTL + time.Second)
	if _, err := s.VerifyAdminOTP(model.AdminVerifyOTPRequest{Phone: adminPhone, OTPCode: code}); err == nil {
		t.Error("OTP kedaluwarsa harus ditolak")
	}
}

func TestGoogleAuth(t *testing.T) {
	ident := &GoogleIdentity{Sub: "g-1", Email: "Siti@Example.com", Name: "Siti"}
	s, repo, _, _ := newTestAuth(fakeGoogle{id: ident})

	res, err := s.GoogleAuth(context.Background(), model.GoogleAuthRequest{IDToken: "x"})
	if err != nil || res.User.Email != "siti@example.com" || res.User.Role != "customer" {
		t.Fatalf("akun baru harus dibuat sebagai customer: %v %+v", err, res)
	}
	if len(repo.users) != 1 {
		t.Fatal("harus ada 1 user")
	}
	if _, err := s.GoogleAuth(context.Background(), model.GoogleAuthRequest{IDToken: "x"}); err != nil || len(repo.users) != 1 {
		t.Error("login kedua tidak boleh membuat user baru")
	}

	s.google = fakeGoogle{err: errors.New("token Google tidak valid")}
	if _, err := s.GoogleAuth(context.Background(), model.GoogleAuthRequest{IDToken: "palsu"}); err == nil {
		t.Error("token invalid harus ditolak")
	}
}

func TestGoogleAuthCannotTakeOverAdmin(t *testing.T) {
	s, repo, _, _ := newTestAuth(fakeGoogle{id: &GoogleIdentity{Sub: "g-9", Email: "boss@example.com", Name: "Boss"}})
	_ = repo.Create(&model.User{Username: "admin", Email: "boss@example.com", Role: "admin"})
	if _, err := s.GoogleAuth(context.Background(), model.GoogleAuthRequest{IDToken: "x"}); err == nil {
		t.Error("email milik admin tidak boleh bisa login lewat Google")
	}
}

func TestGoogleAuthLinksExistingCustomerByEmailAndRefreshesProfile(t *testing.T) {
	s, repo, _, _ := newTestAuth(fakeGoogle{id: &GoogleIdentity{Sub: "g-5", Email: "Dewi@Example.com", Name: "Dewi Baru", Picture: "http://x/new.png"}})
	_ = repo.Create(&model.User{Username: "dewi", Email: "dewi@example.com", FullName: "Dewi Lama", Role: "customer"})

	res, err := s.GoogleAuth(context.Background(), model.GoogleAuthRequest{IDToken: "x"})
	if err != nil {
		t.Fatal(err)
	}
	if len(repo.users) != 1 {
		t.Fatalf("akun lama harus dipakai, bukan dibuat ulang (jumlah: %d)", len(repo.users))
	}
	u := repo.users[0]
	if u.GoogleID != "g-5" || u.FullName != "Dewi Baru" || u.Avatar != "http://x/new.png" {
		t.Errorf("profil tidak diperbarui: %+v", u)
	}
	if res.User.ID != u.ID {
		t.Error("respons harus untuk akun yang sama")
	}
}

func TestGoogleAuthTokenClaims(t *testing.T) {
	s, _, _, _ := newTestAuth(fakeGoogle{id: &GoogleIdentity{Sub: "g-7", Email: "a@example.com", Name: "A"}})
	res, err := s.GoogleAuth(context.Background(), model.GoogleAuthRequest{IDToken: "x"})
	if err != nil {
		t.Fatal(err)
	}
	claims, err := s.VerifyToken(res.Token)
	if err != nil {
		t.Fatalf("token sesi harus lolos VerifyToken: %v", err)
	}
	if (*claims)["role"] != "customer" || (*claims)["email"] != "a@example.com" {
		t.Errorf("klaim salah: %v", *claims)
	}
}

func TestPasswordLoginCannotIssueAdminToken(t *testing.T) {
	s, repo, _, _ := newTestAuth(nil)
	hash, _ := bcrypt.GenerateFromPassword([]byte("rahasia-admin-123"), bcrypt.MinCost)
	_ = repo.Create(&model.User{Username: "admin", Password: string(hash), Role: "admin"})
	_ = repo.Create(&model.User{Username: "budi@example.com", Email: "budi@example.com", Password: string(hash), Role: "customer"})

	if _, err := s.Login(model.LoginRequest{Username: "admin", Password: "rahasia-admin-123"}); err == nil {
		t.Fatal("admin tidak boleh login hanya dengan password")
	}
	if res, err := s.Login(model.LoginRequest{Username: "budi@example.com", Password: "rahasia-admin-123"}); err != nil || res.Token == "" {
		t.Fatalf("customer harus tetap bisa login: %v", err)
	}
}

func TestAdminOTPRequiresGatewayOutsideDev(t *testing.T) {
	s, _, _, _ := newTestAuth(nil)
	s.cfg.WAGatewayURL = ""
	if _, err := s.RequestAdminOTP(model.AdminOTPRequest{Phone: adminPhone, PIN: adminPIN}); err == nil {
		t.Fatal("tanpa gateway di production, OTP tidak boleh dibuat")
	}
	if len(s.otpStore) != 0 {
		t.Error("OTP tidak boleh tersimpan bila gagal terkirim")
	}
	s.cfg.AppEnv = "development"
	s.lastRequest = map[string]time.Time{}
	if _, err := s.RequestAdminOTP(model.AdminOTPRequest{Phone: adminPhone, PIN: adminPIN}); err != nil {
		t.Fatalf("mode development boleh tanpa gateway: %v", err)
	}
}

func TestLogoutRevokesIssuedTokens(t *testing.T) {
	s, repo, _, clock := newTestAuth(nil)
	hash, _ := bcrypt.GenerateFromPassword([]byte("rahasia-123"), bcrypt.MinCost)
	_ = repo.Create(&model.User{Username: "budi@example.com", Email: "budi@example.com", Password: string(hash), Role: "customer"})

	first, err := s.Login(model.LoginRequest{Username: "budi@example.com", Password: "rahasia-123"})
	if err != nil {
		t.Fatal(err)
	}
	claims, _ := s.VerifyToken(first.Token)
	if !s.SessionValid(*claims) {
		t.Fatal("token baru harus valid")
	}

	if err := s.Logout(first.User.ID); err != nil {
		t.Fatal(err)
	}
	if s.SessionValid(*claims) {
		t.Error("token lama harus dicabut setelah logout")
	}

	*clock = clock.Add(time.Second)
	second, _ := s.Login(model.LoginRequest{Username: "budi@example.com", Password: "rahasia-123"})
	claims2, _ := s.VerifyToken(second.Token)
	if !s.SessionValid(*claims2) {
		t.Error("token dari login baru harus valid")
	}
	if s.SessionValid(map[string]any{"sub": float64(999)}) {
		t.Error("akun yang tidak ada tidak boleh punya sesi")
	}
}
