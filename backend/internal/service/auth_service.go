package service

import (
	"context"
	"crypto/rand"
	"crypto/subtle"
	"errors"
	"fmt"
	"log"
	"math/big"
	"net/url"
	"strings"
	"sync"
	"time"

	"cahaya-sayur-backend/internal/config"
	"cahaya-sayur-backend/internal/model"
	"cahaya-sayur-backend/internal/phone"
	"cahaya-sayur-backend/internal/repository"

	"github.com/golang-jwt/jwt/v5"
	"golang.org/x/crypto/bcrypt"
)

type AuthService interface {
	Login(req model.LoginRequest) (*model.LoginResponse, error)
	Register(req model.RegisterRequest) (*model.AuthResponse, error)
	GoogleAuth(ctx context.Context, req model.GoogleAuthRequest) (*model.AuthResponse, error)
	RequestAdminOTP(req model.AdminOTPRequest) (string, error)
	VerifyAdminOTP(req model.AdminVerifyOTPRequest) (*model.AuthResponse, error)
	VerifyToken(tokenString string) (*jwt.MapClaims, error)
	Profile(userID uint) (*model.User, error)
}

const (
	otpTTL          = 5 * time.Minute
	otpResendWait   = time.Minute
	otpMaxFails     = 5
	otpLockDuration = 15 * time.Minute

	customerTokenHours = 24 * 7 // sesi pembeli 7 hari

	CustomerSessionTTL = customerTokenHours * time.Hour
)

var (
	ErrTooManyAttempts = errors.New("terlalu banyak percobaan. Coba lagi dalam beberapa menit")
	errAdminInvalid    = errors.New("nomor WhatsApp atau PIN keamanan tidak valid")
)

type otpItem struct {
	code      string
	expiresAt time.Time
	fails     int
}

type authService struct {
	userRepo  repository.UserRepository
	cfg       *config.Config
	waService WAService
	google    GoogleVerifier
	now       func() time.Time

	// Semua state di bawah dilindungi otpMutex. In-memory: hilang saat restart dan tidak
	// dibagi antar instance (shortcut: cukup untuk 1 instance backend).
	otpMutex    sync.Mutex
	otpStore    map[string]otpItem
	lockedUntil map[string]time.Time
	lastRequest map[string]time.Time
	pinFails    map[string]int
}

func NewAuthService(userRepo repository.UserRepository, cfg *config.Config, waService WAService, google GoogleVerifier) AuthService {
	return &authService{
		userRepo:    userRepo,
		cfg:         cfg,
		waService:   waService,
		google:      google,
		now:         time.Now,
		otpStore:    make(map[string]otpItem),
		lockedUntil: make(map[string]time.Time),
		lastRequest: make(map[string]time.Time),
		pinFails:    make(map[string]int),
	}
}

// 1. Standar Admin/Customer Login dengan Email / Username / No HP & Password
func (s *authService) Login(req model.LoginRequest) (*model.LoginResponse, error) {
	identifier := strings.TrimSpace(req.Username)
	user, err := s.userRepo.FindByUsernameOrEmail(identifier)
	if err != nil {
		return nil, errors.New("email atau kata sandi tidak sesuai")
	}

	if err := bcrypt.CompareHashAndPassword([]byte(user.Password), []byte(req.Password)); err != nil {
		return nil, errors.New("email atau kata sandi tidak sesuai")
	}

	// Admin wajib lewat PIN + OTP WhatsApp; password saja tidak boleh menghasilkan sesi admin.
	if user.Role != "customer" {
		return nil, errors.New("email atau kata sandi tidak sesuai")
	}
	expHours := customerTokenHours

	claims := jwt.MapClaims{
		"sub":      user.ID,
		"username": user.Username,
		"email":    user.Email,
		"name":     user.FullName,
		"role":     user.Role,
		"exp":      time.Now().Add(time.Hour * time.Duration(expHours)).Unix(),
		"iat":      time.Now().Unix(),
	}

	token := jwt.NewWithClaims(jwt.SigningMethodHS256, claims)
	tokenString, err := token.SignedString([]byte(s.cfg.JWTSecret))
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

	// Cek apakah email sudah terdaftar
	existing, _ := s.userRepo.FindByEmail(emailTrimmed)
	if existing != nil {
		return nil, errors.New("email sudah terdaftar. Silakan langsung masuk ke akun Anda.")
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
		Phone:    req.Phone,
		Avatar:   avatar,
		Role:     "customer",
	}

	if err := s.userRepo.Create(&newUser); err != nil {
		return nil, errors.New("gagal mendaftarkan akun baru")
	}

	claims := jwt.MapClaims{
		"sub":      newUser.ID,
		"username": newUser.Username,
		"email":    newUser.Email,
		"name":     newUser.FullName,
		"role":     newUser.Role,
		"exp":      time.Now().Add(time.Hour * customerTokenHours).Unix(),
		"iat":      time.Now().Unix(),
	}

	token := jwt.NewWithClaims(jwt.SigningMethodHS256, claims)
	tokenString, err := token.SignedString([]byte(s.cfg.JWTSecret))
	if err != nil {
		return nil, errors.New("gagal membuat token sesi akun")
	}

	return &model.AuthResponse{
		Token:   tokenString,
		User:    newUser,
		Message: "Pendaftaran akun berhasil! Selamat datang di Cahaya Sayur AR.",
	}, nil
}

// 3. Google OAuth untuk Pembeli: identitas hanya dari ID token yang diverifikasi Google.
func (s *authService) GoogleAuth(ctx context.Context, req model.GoogleAuthRequest) (*model.AuthResponse, error) {
	id, err := s.google.Verify(ctx, req.IDToken)
	if err != nil {
		return nil, err
	}
	email := strings.ToLower(strings.TrimSpace(id.Email))

	user, err := s.userRepo.FindByGoogleID(id.Sub)
	if err != nil || user == nil {
		user, err = s.userRepo.FindByEmail(email)
		if err != nil {
			user = nil
		}
	}

	if user != nil {
		// Akun non-customer (admin) tidak boleh dimasuki lewat Google.
		if user.Role != "customer" {
			return nil, errors.New("akun ini tidak dapat masuk lewat Google")
		}
		user.GoogleID = id.Sub
		if id.Name != "" {
			user.FullName = id.Name
		}
		if id.Picture != "" {
			user.Avatar = id.Picture
		}
		_ = s.userRepo.Update(user)
	} else {
		newUser := model.User{
			Username: email,
			Email:    email,
			FullName: id.Name,
			GoogleID: id.Sub,
			Avatar:   id.Picture,
			Role:     "customer",
		}
		if err := s.userRepo.Create(&newUser); err != nil {
			return nil, fmt.Errorf("gagal membuat akun lewat Google: %w", err)
		}
		user = &newUser
	}

	claims := jwt.MapClaims{
		"sub":      user.ID,
		"username": user.Username,
		"email":    user.Email,
		"name":     user.FullName,
		"role":     user.Role,
		"exp":      time.Now().Add(time.Hour * customerTokenHours).Unix(),
		"iat":      time.Now().Unix(),
	}

	token := jwt.NewWithClaims(jwt.SigningMethodHS256, claims)
	tokenString, err := token.SignedString([]byte(s.cfg.JWTSecret))
	if err != nil {
		return nil, errors.New("gagal membuat token sesi akun")
	}

	return &model.AuthResponse{
		Token:   tokenString,
		User:    *user,
		Message: fmt.Sprintf("Selamat datang, %s!", user.FullName),
	}, nil
}

func (s *authService) isAllowedAdminPhone(number string) bool {
	for _, p := range s.cfg.AdminAllowedPhones {
		if p == number {
			return true
		}
	}
	return false
}

// isLocked: pemanggil memegang otpMutex.
func (s *authService) isLocked(number string) bool {
	until, ok := s.lockedUntil[number]
	if !ok {
		return false
	}
	if s.now().After(until) {
		delete(s.lockedUntil, number)
		return false
	}
	return true
}

// lockNumber: pemanggil memegang otpMutex.
func (s *authService) lockNumber(number string) {
	s.lockedUntil[number] = s.now().Add(otpLockDuration)
	delete(s.otpStore, number)
	delete(s.pinFails, number)
}

// 4. Request OTP Telepon untuk Admin. Kode hanya dikirim lewat WhatsApp, tidak dikembalikan ke pemanggil.
func (s *authService) RequestAdminOTP(req model.AdminOTPRequest) (string, error) {
	number := phone.Normalize(req.Phone)

	s.otpMutex.Lock()
	defer s.otpMutex.Unlock()

	if s.isLocked(number) {
		return "", ErrTooManyAttempts
	}

	allowed := s.isAllowedAdminPhone(number)
	pinOK := subtle.ConstantTimeCompare([]byte(strings.TrimSpace(req.PIN)), []byte(s.cfg.AdminOTPPin)) == 1
	if !allowed || !pinOK {
		if allowed {
			s.pinFails[number]++
			if s.pinFails[number] >= otpMaxFails {
				s.lockNumber(number)
			}
		}
		return "", errAdminInvalid
	}
	delete(s.pinFails, number)

	if last, ok := s.lastRequest[number]; ok && s.now().Sub(last) < otpResendWait {
		return "", errors.New("tunggu 1 menit sebelum meminta kode baru")
	}

	n, err := rand.Int(rand.Reader, big.NewInt(900000))
	if err != nil {
		return "", errors.New("gagal membuat kode OTP")
	}
	code := fmt.Sprintf("%06d", n.Int64()+100000)

	waMessage := fmt.Sprintf(
		"🔐 *VERIFIKASI LOGIN ADMIN CAHAYA SAYUR AR*\n\n"+
			"Kode OTP Anda: *%s*\n\n"+
			"⏳ Berlaku 5 menit.\n"+
			"⚠️ Jangan berikan kode ini kepada siapa pun.",
		code,
	)

	if s.cfg.WAGatewayURL == "" {
		if !s.cfg.IsDev() {
			return "", errors.New("gateway WhatsApp belum dikonfigurasi")
		}
		// Hanya APP_ENV=development: kode muncul di log lokal, tidak pernah di respons API.
		log.Printf("[Auth] (dev) WA_GATEWAY_URL kosong. OTP admin untuk %s: %s", number, code)
	} else if ok, _, err := s.waService.SendMessage(number, waMessage); err != nil || !ok {
		return "", errors.New("gagal mengirim OTP ke WhatsApp. Coba lagi")
	}

	s.otpStore[number] = otpItem{code: code, expiresAt: s.now().Add(otpTTL)}
	s.lastRequest[number] = s.now()

	return "Kode OTP 6-digit dikirim ke WhatsApp Anda", nil
}

// 5. Verifikasi OTP Telepon Admin
func (s *authService) VerifyAdminOTP(req model.AdminVerifyOTPRequest) (*model.AuthResponse, error) {
	number := phone.Normalize(req.Phone)
	otpTrimmed := strings.TrimSpace(req.OTPCode)

	s.otpMutex.Lock()
	if s.isLocked(number) {
		s.otpMutex.Unlock()
		return nil, ErrTooManyAttempts
	}
	item, exists := s.otpStore[number]
	if !exists || !s.isAllowedAdminPhone(number) {
		s.otpMutex.Unlock()
		return nil, errors.New("kode OTP belum diminta atau sudah kedaluwarsa. Silakan minta ulang")
	}
	if s.now().After(item.expiresAt) {
		delete(s.otpStore, number)
		s.otpMutex.Unlock()
		return nil, errors.New("kode OTP sudah kedaluwarsa. Minta kode baru")
	}
	if subtle.ConstantTimeCompare([]byte(item.code), []byte(otpTrimmed)) != 1 {
		item.fails++
		if item.fails >= otpMaxFails {
			s.lockNumber(number)
			s.otpMutex.Unlock()
			return nil, ErrTooManyAttempts
		}
		s.otpStore[number] = item
		s.otpMutex.Unlock()
		return nil, errors.New("kode OTP tidak sesuai")
	}
	delete(s.otpStore, number)
	s.otpMutex.Unlock()

	adminUser, err := s.userRepo.FindByUsername(s.cfg.AdminDefaultUser)
	if err != nil || adminUser == nil {
		newAdmin := model.User{
			Username: s.cfg.AdminDefaultUser,
			FullName: "Admin Cahaya Sayur AR",
			Phone:    number,
			Role:     "admin",
		}
		if err := s.userRepo.Create(&newAdmin); err != nil {
			return nil, errors.New("gagal menyiapkan akun admin")
		}
		adminUser = &newAdmin
	}

	claims := jwt.MapClaims{
		"sub":      adminUser.ID,
		"username": adminUser.Username,
		"role":     "admin",
		"phone":    number,
		"exp":      s.now().Add(time.Hour * time.Duration(s.cfg.JWTExpirationHours)).Unix(),
		"iat":      s.now().Unix(),
	}

	token := jwt.NewWithClaims(jwt.SigningMethodHS256, claims)
	tokenString, err := token.SignedString([]byte(s.cfg.JWTSecret))
	if err != nil {
		return nil, errors.New("gagal membuat sesi login admin")
	}

	return &model.AuthResponse{
		Token:   tokenString,
		User:    *adminUser,
		Message: "Verifikasi berhasil! Selamat bertugas.",
	}, nil
}

// 6. Validasi Token JWT
func (s *authService) VerifyToken(tokenString string) (*jwt.MapClaims, error) {
	token, err := jwt.Parse(tokenString, func(t *jwt.Token) (interface{}, error) {
		if _, ok := t.Method.(*jwt.SigningMethodHMAC); !ok {
			return nil, jwt.ErrSignatureInvalid
		}
		return []byte(s.cfg.JWTSecret), nil
	})

	if err != nil || !token.Valid {
		return nil, errors.New("token tidak valid")
	}

	claims, ok := token.Claims.(jwt.MapClaims)
	if !ok {
		return nil, errors.New("klaim token tidak valid")
	}

	return &claims, nil
}

// Profile mengambil akun dari DB agar data selalu terbaru dan akun yang sudah dihapus tidak punya sesi.
func (s *authService) Profile(userID uint) (*model.User, error) {
	return s.userRepo.FindByID(userID)
}
