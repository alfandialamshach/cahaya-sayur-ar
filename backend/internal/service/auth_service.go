package service

import (
	"errors"
	"fmt"
	"net/url"
	"strings"
	"sync"
	"time"

	"cahaya-sayur-backend/internal/config"
	"cahaya-sayur-backend/internal/model"
	"cahaya-sayur-backend/internal/phone"
	"cahaya-sayur-backend/internal/repository"
	"cahaya-sayur-backend/internal/totp"

	"github.com/golang-jwt/jwt/v5"
	"golang.org/x/crypto/bcrypt"
)

type AuthService interface {
	Login(req model.LoginRequest) (*model.LoginResponse, error)
	Register(req model.RegisterRequest) (*model.AuthResponse, error)
	// SessionValid: false bila token sudah dicabut (logout) atau akunnya tidak ada lagi.
	SessionValid(claims jwt.MapClaims) bool
	// Logout mencabut semua sesi milik user.
	Logout(userID uint) error
	Profile(userID uint) (*model.User, error)
	// RequestPasswordReset mengirim tautan reset ke email pembeli; selalu nil agar email terdaftar tidak bisa ditebak.
	RequestPasswordReset(email string) error
	ResetPassword(token, newPassword string) error
}

const (
	maxLoginFails     = 5
	loginLockDuration = 15 * time.Minute

	// Sesi pembeli 7 hari.
	CustomerSessionTTL = 7 * 24 * time.Hour
	sessionCacheTTL    = 30 * time.Second // versi token dicek ke DB paling sering tiap 30 detik per user
)

var (
	ErrTooManyAttempts = errors.New("terlalu banyak percobaan. Coba lagi dalam beberapa menit")
	errBadLogin        = errors.New("email atau kata sandi tidak sesuai")
)

// loginFail menghitung login gagal dalam satu jendela waktu; kedaluwarsa agar memori tidak bisa dipenuhi penyerang.
type loginFail struct {
	count   int
	expires time.Time
}

// dummyHash dipakai agar login akun yang tidak ada tetap memakan waktu bcrypt (anti enumerasi akun lewat waktu respons).
var dummyHash, _ = bcrypt.GenerateFromPassword([]byte("bukan-kata-sandi-siapa-pun"), bcrypt.DefaultCost)

type authService struct {
	userRepo repository.UserRepository
	cfg      *config.Config
	mailer   Mailer // nil = email nonaktif
	totpKey  []byte // nil = admin tanpa kode autentikator
	now      func() time.Time
	async    func(func()) // goroutine; tes menggantinya agar berjalan inline

	// Semua state di bawah dilindungi lockMu. In-memory: hilang saat restart dan tidak
	// dibagi antar instance (shortcut: cukup untuk 1 instance backend).
	lockMu      sync.Mutex
	lockedUntil map[string]time.Time
	loginFails  map[string]loginFail // kunci: IP + "|" + akun
	resetSent   map[string]time.Time // email -> waktu permintaan reset terakhir
	lastTOTP    int64                // langkah TOTP terakhir yang dipakai (cegah kode diputar ulang)

	sessMu   sync.Mutex
	sessions map[uint]sessionEntry
}

type sessionEntry struct {
	version   int
	checkedAt time.Time
}

func NewAuthService(userRepo repository.UserRepository, cfg *config.Config, mailer Mailer) AuthService {
	key, _ := totp.DecodeSecret(cfg.AdminTOTPSecret) // config.fromEnv sudah menolak nilai yang tidak valid
	return &authService{
		totpKey:     key,
		userRepo:    userRepo,
		cfg:         cfg,
		mailer:      mailer,
		now:         time.Now,
		async:       func(f func()) { go f() },
		lockedUntil: make(map[string]time.Time),
		loginFails:  make(map[string]loginFail),
		resetSent:   make(map[string]time.Time),
		sessions:    make(map[uint]sessionEntry),
	}
}

// 1. Login dengan email / username / no HP dan password. Berlaku untuk pembeli dan admin.
func (s *authService) Login(req model.LoginRequest) (*model.LoginResponse, error) {
	identifier := strings.TrimSpace(req.Username)
	// Kunci kegagalan per IP + akun: penyerang hanya mengunci dirinya sendiri, bukan pemilik akun dari IP lain.
	failKey := req.ClientIP + "|" + strings.ToLower(identifier)

	s.lockMu.Lock()
	locked := s.isLocked(failKey)
	s.lockMu.Unlock()
	if locked {
		return nil, ErrTooManyAttempts
	}

	user, err := s.userRepo.FindByUsernameOrEmail(identifier)
	hash := dummyHash // akun tidak ada: tetap hitung bcrypt agar waktu respons tidak membocorkan akun
	if err == nil {
		hash = []byte(user.Password)
	}
	passOK := bcrypt.CompareHashAndPassword(hash, []byte(req.Password)) == nil // selalu dihitung, juga untuk akun yang tidak ada
	ok := err == nil && passOK
	if ok && user.Role != "customer" && s.totpKey != nil {
		ok = s.consumeTOTP(req.Code) // password benar tetapi kode salah dijawab sama seperti password salah
	}
	if !ok {
		s.lockMu.Lock()
		ferr := s.recordLoginFail(failKey)
		s.lockMu.Unlock()
		if ferr != nil {
			return nil, ferr
		}
		return nil, errBadLogin
	}
	s.lockMu.Lock()
	delete(s.loginFails, failKey)
	s.lockMu.Unlock()

	ttl := CustomerSessionTTL
	if user.Role != "customer" {
		ttl = time.Duration(s.cfg.JWTExpirationHours) * time.Hour
	}
	tokenString, err := s.signSession(user, ttl)
	if err != nil {
		return nil, errors.New("gagal membuat token login")
	}

	return &model.LoginResponse{
		Token: tokenString,
		User:  *user,
	}, nil
}

// 2. Standar Pendaftaran Akun Pembeli Baru (Register Form)
func (s *authService) Register(req model.RegisterRequest) (*model.AuthResponse, error) {
	emailTrimmed := strings.TrimSpace(strings.ToLower(req.Email))
	if emailTrimmed == "" || !strings.Contains(emailTrimmed, "@") {
		return nil, errors.New("format alamat email tidak valid")
	}
	if len(req.Password) < 8 {
		return nil, errors.New("kata sandi minimal 8 karakter")
	}

	// Nomor HP opsional, tetapi bila diisi harus nomor sungguhan dan belum dipakai akun lain
	// (dipakai sebagai alternatif login, jadi tidak boleh berupa teks bebas).
	phoneNorm := ""
	if p := strings.TrimSpace(req.Phone); p != "" {
		phoneNorm = phone.Normalize(p)
		if len(phoneNorm) < 9 || len(phoneNorm) > 15 {
			return nil, errors.New("nomor HP tidak valid")
		}
		if u, _ := s.userRepo.FindByPhone(phoneNorm); u != nil {
			return nil, errors.New("nomor HP sudah dipakai akun lain. Kosongkan nomor HP atau masuk ke akun Anda")
		}
	}

	// Cek apakah email sudah terdaftar
	existing, _ := s.userRepo.FindByEmail(emailTrimmed)
	if existing != nil {
		return nil, errors.New("email sudah terdaftar. Silakan langsung masuk ke akun Anda")
	}

	hashedPass, err := bcrypt.GenerateFromPassword([]byte(req.Password), bcrypt.DefaultCost)
	if err != nil {
		return nil, errors.New("gagal memproses kata sandi")
	}

	avatar := fmt.Sprintf("https://ui-avatars.com/api/?name=%s&background=059669&color=fff&bold=true", url.QueryEscape(req.FullName))

	newUser := model.User{
		Username: emailTrimmed,
		Password: string(hashedPass),
		FullName: req.FullName,
		Email:    emailTrimmed,
		Phone:    phoneNorm,
		Avatar:   avatar,
		Role:     "customer",
	}

	if err := s.userRepo.Create(&newUser); err != nil {
		return nil, errors.New("gagal mendaftarkan akun baru")
	}

	tokenString, err := s.signSession(&newUser, CustomerSessionTTL)
	if err != nil {
		return nil, errors.New("gagal membuat token sesi akun")
	}

	return &model.AuthResponse{
		Token:   tokenString,
		User:    newUser,
		Message: "Pendaftaran akun berhasil! Selamat datang di Cahaya Sayur AR.",
	}, nil
}

// consumeTOTP menerima kode yang cocok dengan waktu sekarang, sekali saja per langkah 30 detik.
func (s *authService) consumeTOTP(code string) bool {
	step, ok := totp.Match(s.totpKey, code, s.now())
	if !ok {
		return false
	}
	s.lockMu.Lock()
	defer s.lockMu.Unlock()
	if step <= s.lastTOTP {
		return false
	}
	s.lastTOTP = step
	return true
}

// isLocked: pemanggil memegang lockMu.
func (s *authService) isLocked(key string) bool {
	until, ok := s.lockedUntil[key]
	if !ok {
		return false
	}
	if s.now().After(until) {
		delete(s.lockedUntil, key)
		return false
	}
	return true
}

// maxTrackedFails membatasi jumlah kunci yang dilacak; di atas ini permintaan baru ditolak.
const maxTrackedFails = 20000

// recordLoginFail mencatat satu login gagal untuk kunci (IP + akun) dan mengunci kunci itu setelah maxLoginFails.
// Berlaku sama untuk SEMUA akun (ada atau tidak), jadi respons tidak membedakan akun.
// Pemanggil memegang lockMu.
func (s *authService) recordLoginFail(key string) error {
	now := s.now()
	if len(s.loginFails)+len(s.lockedUntil) >= maxTrackedFails {
		for k, f := range s.loginFails {
			if now.After(f.expires) {
				delete(s.loginFails, k)
			}
		}
		for k, until := range s.lockedUntil {
			if now.After(until) {
				delete(s.lockedUntil, k)
			}
		}
		if len(s.loginFails)+len(s.lockedUntil) >= maxTrackedFails {
			return ErrTooManyAttempts
		}
	}
	f := s.loginFails[key]
	if now.After(f.expires) {
		f = loginFail{}
	}
	f.count++
	f.expires = now.Add(loginLockDuration)
	if f.count >= maxLoginFails {
		s.lockedUntil[key] = now.Add(loginLockDuration)
		delete(s.loginFails, key)
		return nil
	}
	s.loginFails[key] = f
	return nil
}

// Profile mengambil akun dari DB agar data selalu terbaru dan akun yang sudah dihapus tidak punya sesi.
func (s *authService) Profile(userID uint) (*model.User, error) {
	return s.userRepo.FindByID(userID)
}

// signSession menerbitkan JWT sesi. Klaim "tv" (token version) dicocokkan ke DB agar logout bisa mencabut token.
func (s *authService) signSession(u *model.User, ttl time.Duration) (string, error) {
	now := s.now()
	claims := jwt.MapClaims{
		"sub":      u.ID,
		"username": u.Username,
		"email":    u.Email,
		"name":     u.FullName,
		"role":     u.Role,
		"tv":       u.TokenVersion,
		"exp":      now.Add(ttl).Unix(),
		"iat":      now.Unix(),
	}
	signed, err := jwt.NewWithClaims(jwt.SigningMethodHS256, claims).SignedString([]byte(s.cfg.JWTSecret))
	if err != nil {
		return "", errors.New("gagal membuat token sesi")
	}
	return signed, nil
}

func (s *authService) SessionValid(claims jwt.MapClaims) bool {
	sub, ok := claims["sub"].(float64)
	if !ok {
		return false
	}
	tv, _ := claims["tv"].(float64) // token lama tanpa "tv" dianggap versi 0
	id := uint(sub)

	s.sessMu.Lock()
	e, hit := s.sessions[id]
	s.sessMu.Unlock()
	if !hit || s.now().Sub(e.checkedAt) > sessionCacheTTL {
		u, err := s.userRepo.FindByID(id)
		if err != nil || u == nil {
			return false
		}
		e = sessionEntry{version: u.TokenVersion, checkedAt: s.now()}
		s.sessMu.Lock()
		s.sessions[id] = e
		s.sessMu.Unlock()
	}
	return int(tv) == e.version
}

func (s *authService) Logout(userID uint) error {
	err := s.userRepo.BumpTokenVersion(userID)
	s.sessMu.Lock()
	delete(s.sessions, userID)
	s.sessMu.Unlock()
	return err
}
