package service

import (
	"context"
	"crypto/rand"
	"crypto/rsa"
	"testing"
	"time"

	"github.com/golang-jwt/jwt/v5"
)

func signGoogleToken(t *testing.T, key *rsa.PrivateKey, kid string, claims jwt.MapClaims) string {
	t.Helper()
	tok := jwt.NewWithClaims(jwt.SigningMethodRS256, claims)
	tok.Header["kid"] = kid
	s, err := tok.SignedString(key)
	if err != nil {
		t.Fatal(err)
	}
	return s
}

func TestGoogleVerifier(t *testing.T) {
	key, _ := rsa.GenerateKey(rand.Reader, 2048)
	other, _ := rsa.GenerateKey(rand.Reader, 2048)
	v := &googleVerifier{
		clientID:  "client-123",
		keys:      map[string]*rsa.PublicKey{"k1": &key.PublicKey},
		fetchedAt: time.Now(),
	}
	good := func() jwt.MapClaims {
		return jwt.MapClaims{
			"iss": "https://accounts.google.com", "aud": "client-123", "sub": "sub-1",
			"email": "a@b.com", "email_verified": true, "name": "A",
			"exp": time.Now().Add(time.Hour).Unix(),
		}
	}

	if id, err := v.Verify(context.Background(), signGoogleToken(t, key, "k1", good())); err != nil || id.Email != "a@b.com" {
		t.Fatalf("token valid harus lolos: %v", err)
	}

	mutate := func(f func(jwt.MapClaims)) string {
		c := good()
		f(c)
		return signGoogleToken(t, key, "k1", c)
	}
	bad := map[string]string{
		"tanda tangan palsu": signGoogleToken(t, other, "k1", good()),
		"audience salah":     mutate(func(c jwt.MapClaims) { c["aud"] = "lain" }),
		"issuer salah":       mutate(func(c jwt.MapClaims) { c["iss"] = "evil.com" }),
		"kedaluwarsa":        mutate(func(c jwt.MapClaims) { c["exp"] = time.Now().Add(-time.Hour).Unix() }),
		"email belum verif":  mutate(func(c jwt.MapClaims) { c["email_verified"] = false }),
		"kid tak dikenal":    signGoogleToken(t, key, "zzz", good()),
		"bukan jwt":          "abc",
	}
	for name, tok := range bad {
		if _, err := v.Verify(context.Background(), tok); err == nil {
			t.Errorf("%s: harus ditolak", name)
		}
	}
}

func TestGoogleVerifierNoClientID(t *testing.T) {
	if _, err := NewGoogleVerifier("").Verify(context.Background(), "x"); err == nil {
		t.Error("tanpa client ID harus error")
	}
}
