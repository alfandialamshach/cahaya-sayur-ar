// Package totp menghitung dan memeriksa kode sekali pakai berbasis waktu (RFC 6238, SHA-1, 6 digit, 30 detik),
// yang dipahami semua aplikasi autentikator (Google Authenticator, Authy, Aegis, dst.).
package totp

import (
	"crypto/hmac"
	"crypto/sha1"
	"encoding/base32"
	"encoding/binary"
	"errors"
	"fmt"
	"strings"
	"time"
)

const (
	stepSeconds  = 30
	MinSecretLen = 10 // byte (80 bit); kunci dari aplikasi umumnya 20 byte
	digits       = 6
	driftSteps   = 1 // toleransi jam lebih cepat/lambat satu langkah (30 detik)
	modulo       = 1_000_000
)

// DecodeSecret membaca kunci base32 (huruf besar/kecil, spasi, dan tanda = diabaikan).
func DecodeSecret(s string) ([]byte, error) {
	clean := strings.ToUpper(strings.NewReplacer(" ", "", "-", "", "=", "").Replace(s))
	b, err := base32.StdEncoding.WithPadding(base32.NoPadding).DecodeString(clean)
	if err != nil {
		return nil, errors.New("bukan base32 yang valid")
	}
	if len(b) < MinSecretLen {
		return nil, fmt.Errorf("terlalu pendek (minimal %d byte / 16 karakter base32)", MinSecretLen)
	}
	return b, nil
}

// At menghitung kode untuk satu langkah waktu (detik Unix / 30).
func At(secret []byte, step int64) string {
	var msg [8]byte
	binary.BigEndian.PutUint64(msg[:], uint64(step))
	mac := hmac.New(sha1.New, secret)
	mac.Write(msg[:])
	sum := mac.Sum(nil)
	off := sum[len(sum)-1] & 0x0f
	code := (binary.BigEndian.Uint32(sum[off:off+4]) & 0x7fffffff) % modulo
	return fmt.Sprintf("%0*d", digits, code)
}

// Match memeriksa kode terhadap waktu sekarang (dengan toleransi satu langkah) dan mengembalikan langkah yang cocok.
// Pemanggil menolak langkah yang sudah pernah dipakai agar kode tidak bisa diputar ulang.
func Match(secret []byte, code string, now time.Time) (int64, bool) {
	code = strings.TrimSpace(code)
	if len(code) != digits {
		return 0, false
	}
	cur := now.Unix() / stepSeconds
	found, step := false, int64(0)
	for d := int64(-driftSteps); d <= driftSteps; d++ { // semua langkah diperiksa agar waktu respons tetap
		if hmac.Equal([]byte(At(secret, cur+d)), []byte(code)) {
			found, step = true, cur+d
		}
	}
	return step, found
}
