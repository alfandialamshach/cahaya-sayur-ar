package service

import (
	"errors"
	"fmt"
	"math/rand"
	"net/url"
	"strings"
	"sync"
	"time"

	"cahaya-sayur-backend/internal/config"
	"cahaya-sayur-backend/internal/model"
	"cahaya-sayur-backend/internal/repository"

	"github.com/golang-jwt/jwt/v5"
	"golang.org/x/crypto/bcrypt"
)

type AuthService interface {
	Login(req model.LoginRequest) (*model.LoginResponse, error)
	Register(req model.RegisterRequest) (*model.AuthResponse, error)
	GoogleAuth(req model.GoogleAuthRequest) (*model.AuthResponse, error)
	RequestAdminOTP(req model.AdminOTPRequest) (string, string, string, error)
	VerifyAdminOTP(req model.AdminVerifyOTPRequest) (*model.AuthResponse, error)
	VerifyToken(tokenString string) (*jwt.MapClaims, error)
}

type otpItem struct {
	code      string
	expiresAt time.Time
}

type authService struct {
	userRepo  repository.UserRepository
	cfg       *config.Config
	waService WAService
	otpMutex  sync.RWMutex
	otpStore  map[string]otpItem
}

func NewAuthService(userRepo repository.UserRepository, cfg *config.Config, waService WAService) AuthService {
	return &authService{
		userRepo:  userRepo,
		cfg:       cfg,
		waService: waService,
		otpStore:  make(map[string]otpItem),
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

	expHours := s.cfg.JWTExpirationHours
	if user.Role == "customer" {
		expHours = 24 * 30 // 30 hari untuk pembeli
	}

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
	if len(req.Password) < 6 {
		return nil, errors.New("kata sandi minimal 6 karakter")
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
		"exp":      time.Now().Add(time.Hour * 24 * 30).Unix(),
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

// 3. Google OAuth untuk Pembeli (Login / Bikin Akun Baru Lewat Google)
func (s *authService) GoogleAuth(req model.GoogleAuthRequest) (*model.AuthResponse, error) {
	if req.GoogleID == "" || req.Email == "" {
		return nil, errors.New("data Google login tidak lengkap")
	}

	var user *model.User
	var err error

	// Cari berdasarkan Google ID terlebih dahulu
	user, err = s.userRepo.FindByGoogleID(req.GoogleID)
	if err != nil || user == nil {
		// Jika belum ketemu, cari via email
		user, err = s.userRepo.FindByEmail(req.Email)
	}

	if user != nil {
		// Update data profil terbaru dari Google
		user.GoogleID = req.GoogleID
		user.FullName = req.Name
		if req.Avatar != "" {
			user.Avatar = req.Avatar
		}
		_ = s.userRepo.Update(user)
	} else {
		// Buat akun baru untuk customer lewat Google
		newUser := model.User{
			Username: req.Email,
			Email:    req.Email,
			FullName: req.Name,
			GoogleID: req.GoogleID,
			Avatar:   req.Avatar,
			Role:     "customer",
		}
		if err := s.userRepo.Create(&newUser); err != nil {
			return nil, fmt.Errorf("gagal membuat akun lewat Google: %w", err)
		}
		user = &newUser
	}

	// Generate JWT Token Customer (Aktif 30 Hari)
	claims := jwt.MapClaims{
		"sub":      user.ID,
		"username": user.Username,
		"email":    user.Email,
		"name":     user.FullName,
		"role":     user.Role,
		"exp":      time.Now().Add(time.Hour * 24 * 30).Unix(),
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

// 4. Request OTP Telepon untuk Admin
func (s *authService) RequestAdminOTP(req model.AdminOTPRequest) (string, string, string, error) {
	cleanNumber := sanitizePhone(req.Phone)
	if len(cleanNumber) < 9 {
		return "", "", "", errors.New("nomor telepon / WhatsApp tidak valid")
	}

	// Validasi PIN keamanan admin (Default 1234 atau password admin default)
	pinTrimmed := strings.TrimSpace(req.PIN)
	if pinTrimmed != "1234" && pinTrimmed != s.cfg.AdminDefaultPass {
		adminUser, err := s.userRepo.FindByUsername(s.cfg.AdminDefaultUser)
		if err != nil || adminUser == nil || bcrypt.CompareHashAndPassword([]byte(adminUser.Password), []byte(pinTrimmed)) != nil {
			return "", "", "", errors.New("PIN keamanan tidak valid. Hubungi pengelola toko.")
		}
	}

	// Generate kode OTP 6-digit acak
	rng := rand.New(rand.NewSource(time.Now().UnixNano()))
	code := fmt.Sprintf("%06d", rng.Intn(900000)+100000)

	// Simpan di in-memory store dengan expiry 5 menit
	s.otpMutex.Lock()
	s.otpStore[cleanNumber] = otpItem{
		code:      code,
		expiresAt: time.Now().Add(5 * time.Minute),
	}
	s.otpMutex.Unlock()

	// Susun pesan WhatsApp resmi
	waMessage := fmt.Sprintf(
		"🔐 *VERIFIKASI LOGIN ADMIN CAHAYA SAYUR AR*\n\n"+
			"Halo Admin/Petugas!\n"+
			"Kode OTP Verifikasi Nomor Telepon Anda adalah: *%s*\n\n"+
			"⏳ Berlaku selama 5 menit.\n"+
			"⚠️ PENTING: Jangan berikan kode OTP ini kepada siapa pun demi keamanan toko.",
		code,
	)

	// Kirim via WAService
	_, _, _ = s.waService.SendMessage(cleanNumber, waMessage)

	// Dapatkan direct link WhatsApp Web
	waUrl := s.waService.GetWhatsAppWebURL(cleanNumber, waMessage)
	message := fmt.Sprintf("Kode OTP 6-digit berhasil dikirim ke nomor WhatsApp +%s", cleanNumber)

	return message, waUrl, code, nil
}

// 5. Verifikasi OTP Telepon Admin
func (s *authService) VerifyAdminOTP(req model.AdminVerifyOTPRequest) (*model.AuthResponse, error) {
	cleanNumber := sanitizePhone(req.Phone)
	otpTrimmed := strings.TrimSpace(req.OTPCode)

	if otpTrimmed == "" || len(otpTrimmed) < 6 {
		return nil, errors.New("masukkan 6-digit kode OTP")
	}

	s.otpMutex.Lock()
	item, exists := s.otpStore[cleanNumber]
	if !exists {
		s.otpMutex.Unlock()
		return nil, errors.New("kode OTP belum diminta atau sudah kedaluwarsa. Silakan minta ulang.")
	}

	if time.Now().After(item.expiresAt) {
		delete(s.otpStore, cleanNumber)
		s.otpMutex.Unlock()
		return nil, errors.New("kode OTP sudah kedaluwarsa (lebih dari 5 menit). Minta kode baru.")
	}

	if item.code != otpTrimmed {
		s.otpMutex.Unlock()
		return nil, errors.New("kode OTP tidak sesuai. Silakan periksa kembali pesan WhatsApp Anda.")
	}

	delete(s.otpStore, cleanNumber)
	s.otpMutex.Unlock()

	adminUser, err := s.userRepo.FindByUsername(s.cfg.AdminDefaultUser)
	if err != nil || adminUser == nil {
		newAdmin := model.User{
			Username: s.cfg.AdminDefaultUser,
			FullName: "Admin Cahaya Sayur AR",
			Phone:    cleanNumber,
			Role:     "admin",
		}
		_ = s.userRepo.Create(&newAdmin)
		adminUser = &newAdmin
	} else if adminUser.Phone == "" {
		adminUser.Phone = cleanNumber
		_ = s.userRepo.Update(adminUser)
	}

	claims := jwt.MapClaims{
		"sub":      adminUser.ID,
		"username": adminUser.Username,
		"role":     "admin",
		"phone":    cleanNumber,
		"exp":      time.Now().Add(time.Hour * time.Duration(s.cfg.JWTExpirationHours)).Unix(),
		"iat":      time.Now().Unix(),
	}

	token := jwt.NewWithClaims(jwt.SigningMethodHS256, claims)
	tokenString, err := token.SignedString([]byte(s.cfg.JWTSecret))
	if err != nil {
		return nil, errors.New("gagal membuat sesi login admin")
	}

	return &model.AuthResponse{
		Token:   tokenString,
		User:    *adminUser,
		Message: "Verifikasi login nomor telepon berhasil! Selamat bertugas.",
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

func sanitizePhone(input string) string {
	var sb strings.Builder
	for _, ch := range input {
		if ch >= '0' && ch <= '9' {
			sb.WriteRune(ch)
		}
	}
	num := sb.String()
	if strings.HasPrefix(num, "0") {
		num = "62" + num[1:]
	} else if !strings.HasPrefix(num, "62") && len(num) > 8 {
		num = "62" + num
	}
	return num
}
