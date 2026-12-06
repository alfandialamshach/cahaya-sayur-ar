package service

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"errors"
	"fmt"
	"log"
	"strconv"
	"strings"
	"time"

	"cahaya-sayur-backend/internal/model"

	"golang.org/x/crypto/bcrypt"
)

const (
	resetTokenTTL      = 30 * time.Minute
	resetEmailCooldown = time.Minute
)

var errResetInvalid = errors.New("tautan reset tidak valid atau sudah kedaluwarsa. Minta tautan baru")

// resetSig menandatangani id + kedaluwarsa + hash password SAAT INI. Setelah password berganti, hash berubah
// sehingga tautan lama otomatis tidak berlaku (sekali pakai tanpa tabel token).
func (s *authService) resetSig(id uint, exp int64, pwHash string) string {
	m := hmac.New(sha256.New, []byte(s.cfg.JWTSecret))
	fmt.Fprintf(m, "pwreset|%d|%d|%s", id, exp, pwHash) // awalan "pwreset" memisahkan domain dari JWT sesi
	return hex.EncodeToString(m.Sum(nil))
}

func (s *authService) resetToken(u *model.User) string {
	exp := s.now().Add(resetTokenTTL).Unix()
	return fmt.Sprintf("%d.%d.%s", u.ID, exp, s.resetSig(u.ID, exp, u.Password))
}

// RequestPasswordReset mengirim tautan reset ke email pembeli. Selalu mengembalikan nil agar penyerang tidak bisa
// menebak email terdaftar; kegagalan hanya dicatat di log. Akun admin tidak pernah bisa direset lewat sini
// (password admin dikelola lewat env).
func (s *authService) RequestPasswordReset(email string) error {
	email = strings.ToLower(strings.TrimSpace(email))

	s.lockMu.Lock()
	if last, ok := s.resetSent[email]; ok && s.now().Sub(last) < resetEmailCooldown {
		s.lockMu.Unlock()
		return nil // cegah membanjiri kotak masuk korban
	}
	if len(s.resetSent) >= maxTrackedFails {
		for k, t := range s.resetSent {
			if s.now().Sub(t) >= resetEmailCooldown {
				delete(s.resetSent, k)
			}
		}
		if len(s.resetSent) >= maxTrackedFails {
			s.lockMu.Unlock()
			return nil
		}
	}
	s.resetSent[email] = s.now()
	s.lockMu.Unlock()

	user, err := s.userRepo.FindByEmail(email)
	if err != nil || user == nil || user.Role != "customer" {
		return nil
	}

	link := s.cfg.AppBaseURL + "/reset-password?token=" + s.resetToken(user)
	body := fmt.Sprintf("Halo %s,\n\nKami menerima permintaan untuk mengatur ulang kata sandi akun Cahaya Sayur Anda. "+
		"Buka tautan berikut (berlaku %d menit, hanya bisa dipakai sekali):\n\n%s\n\n"+
		"Jika Anda tidak memintanya, abaikan email ini; kata sandi Anda tidak berubah.\n\nCahaya Sayur",
		user.FullName, int(resetTokenTTL.Minutes()), link)

	if s.mailer == nil {
		if s.cfg.IsDev() {
			log.Printf("[Auth] (dev) SMTP belum dikonfigurasi. Tautan reset untuk %s: %s", email, link)
		} else {
			log.Printf("[Auth] permintaan reset password untuk akun ada, tetapi SMTP belum dikonfigurasi")
		}
		return nil
	}
	// Kirim di goroutine: waktu respons tidak boleh membedakan email terdaftar dan tidak.
	s.async(func() {
		if err := s.mailer.Send(user.Email, "Atur ulang kata sandi Cahaya Sayur", body); err != nil {
			log.Printf("[Auth] gagal mengirim email reset: %v", err)
		}
	})
	return nil
}

// ResetPassword memasang password baru bila token sah, lalu mencabut semua sesi akun itu.
func (s *authService) ResetPassword(token, newPassword string) error {
	parts := strings.Split(token, ".")
	if len(parts) != 3 {
		return errResetInvalid
	}
	id, err1 := strconv.ParseUint(parts[0], 10, 32)
	exp, err2 := strconv.ParseInt(parts[1], 10, 64)
	if err1 != nil || err2 != nil || s.now().Unix() > exp {
		return errResetInvalid
	}
	user, err := s.userRepo.FindByID(uint(id))
	if err != nil || user == nil || user.Role != "customer" {
		return errResetInvalid
	}
	if !hmac.Equal([]byte(parts[2]), []byte(s.resetSig(user.ID, exp, user.Password))) {
		return errResetInvalid
	}

	if len(newPassword) < 8 {
		return errors.New("kata sandi minimal 8 karakter")
	}
	if len(newPassword) > 72 { // bcrypt memotong di 72 byte
		return errors.New("kata sandi maksimal 72 karakter")
	}
	hash, err := bcrypt.GenerateFromPassword([]byte(newPassword), bcrypt.DefaultCost)
	if err != nil {
		return errors.New("gagal memproses kata sandi")
	}
	user.Password = string(hash)
	user.TokenVersion++ // semua sesi lama (termasuk milik pembajak) langsung tidak berlaku
	if err := s.userRepo.Update(user); err != nil {
		return errors.New("gagal menyimpan kata sandi baru")
	}
	s.sessMu.Lock()
	delete(s.sessions, user.ID)
	s.sessMu.Unlock()
	return nil
}
