package service

import (
	"errors"
	"testing"
	"time"

	"cahaya-sayur-backend/internal/config"
	"cahaya-sayur-backend/internal/model"

	"github.com/golang-jwt/jwt/v5"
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
func (r *fakeUserRepo) FindByID(id uint) (*model.User, error) {
	return r.find(func(u *model.User) bool { return u.ID == id })
}
func (r *fakeUserRepo) FindByPhone(v string) (*model.User, error) {
	return r.find(func(u *model.User) bool { return u.Phone != "" && u.Phone == v })
}
func (r *fakeUserRepo) FindByEmail(v string) (*model.User, error) {
	return r.find(func(u *model.User) bool { return u.Email == v })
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

func newTestAuth() (*authService, *fakeUserRepo, *time.Time) {
	cfg := &config.Config{
		JWTSecret:          "0123456789abcdef0123456789abcdef",
		JWTExpirationHours: 1,
		AdminDefaultUser:   "admin",
		AppBaseURL:         "https://toko.test",
	}
	repo := &fakeUserRepo{}
	svc := NewAuthService(repo, cfg, nil).(*authService)
	svc.async = func(f func()) { f() }
	clock := time.Now()
	svc.now = func() time.Time { return clock }
	return svc, repo, &clock
}

func TestLogoutRevokesIssuedTokens(t *testing.T) {
	s, repo, clock := newTestAuth()
	hash, _ := bcrypt.GenerateFromPassword([]byte("rahasia-123"), bcrypt.MinCost)
	_ = repo.Create(&model.User{Username: "budi@example.com", Email: "budi@example.com", Password: string(hash), Role: "customer"})

	first, err := s.Login(model.LoginRequest{Username: "budi@example.com", Password: "rahasia-123"})
	if err != nil {
		t.Fatal(err)
	}
	claims := parseClaims(t, s, first.Token)
	if !s.SessionValid(claims) {
		t.Fatal("token baru harus valid")
	}

	if err := s.Logout(first.User.ID); err != nil {
		t.Fatal(err)
	}
	if s.SessionValid(claims) {
		t.Error("token lama harus dicabut setelah logout")
	}

	*clock = clock.Add(time.Second)
	second, _ := s.Login(model.LoginRequest{Username: "budi@example.com", Password: "rahasia-123"})
	claims2 := parseClaims(t, s, second.Token)
	if !s.SessionValid(claims2) {
		t.Error("token dari login baru harus valid")
	}
	if s.SessionValid(map[string]any{"sub": float64(999)}) {
		t.Error("akun yang tidak ada tidak boleh punya sesi")
	}
}

func TestAdminLoginWithPassword(t *testing.T) {
	s, repo, _ := newTestAuth()
	hash, _ := bcrypt.GenerateFromPassword([]byte("rahasia-admin-123"), bcrypt.MinCost)
	_ = repo.Create(&model.User{Username: "admin", Password: string(hash), Role: "admin"})

	if _, err := s.Login(model.LoginRequest{Username: "admin", Password: "salah-salah-123"}); err == nil {
		t.Fatal("password salah harus ditolak")
	}
	res, err := s.Login(model.LoginRequest{Username: "admin", Password: "rahasia-admin-123"})
	if err != nil || res.Token == "" || res.User.Role != "admin" {
		t.Fatalf("admin harus bisa login dengan password: %v", err)
	}
	claims := parseClaims(t, s, res.Token)
	ttl := time.Duration(claims["exp"].(float64)-claims["iat"].(float64)) * time.Second
	if ttl != time.Hour { // JWTExpirationHours tes = 1, bukan 7 hari milik pembeli
		t.Errorf("masa berlaku sesi admin %v, want 1h", ttl)
	}
}

func TestRegisterValidatesAndNormalizesPhone(t *testing.T) {
	s, repo, _ := newTestAuth()
	reg := func(email, ph string) error {
		_, err := s.Register(model.RegisterRequest{FullName: "X", Email: email, Password: "sandi-123456", Phone: ph})
		return err
	}
	if err := reg("a@example.com", "korban@example.com"); err == nil {
		t.Error("nomor HP berisi teks/email harus ditolak (dulu bisa dipakai membajak login)")
	}
	if err := reg("a@example.com", "12345"); err == nil {
		t.Error("nomor HP terlalu pendek harus ditolak")
	}
	if err := reg("a@example.com", "0812-0000-1111"); err != nil {
		t.Fatal(err)
	}
	if got := repo.users[0].Phone; got != "6281200001111" {
		t.Errorf("nomor harus disimpan dalam bentuk 62..., got %q", got)
	}
	if err := reg("b@example.com", "+62 812 0000 1111"); err == nil {
		t.Error("nomor yang sama (format beda) tidak boleh dipakai akun kedua")
	}
	if err := reg("c@example.com", ""); err != nil {
		t.Errorf("nomor HP boleh kosong: %v", err)
	}
}

// parseClaims membaca klaim JWT sesi buatan service (tes satu paket boleh memakai kunci config-nya).
func parseClaims(t *testing.T, s *authService, token string) jwt.MapClaims {
	t.Helper()
	claims := jwt.MapClaims{}
	if _, err := jwt.ParseWithClaims(token, claims, func(*jwt.Token) (any, error) { return []byte(s.cfg.JWTSecret), nil }); err != nil {
		t.Fatalf("token tidak bisa dibaca: %v", err)
	}
	return claims
}
