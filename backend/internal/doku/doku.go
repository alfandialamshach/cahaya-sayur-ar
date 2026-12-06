// Package doku: klien DOKU Checkout (non-SNAP) — membuat sesi bayar dan memverifikasi notifikasi.
// Dokumen: https://developers.doku.com (Signature Component, DOKU Checkout, HTTP Notification).
package doku

import (
	"bytes"
	"context"
	"crypto/hmac"
	"crypto/rand"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"strings"
	"time"
)

const (
	SandboxURL    = "https://api-sandbox.doku.com"
	checkoutPath  = "/checkout/v1/payment"
	maxRespBytes  = 1 << 20
	StatusSuccess = "SUCCESS"
	StatusFailed  = "FAILED"
)

type Client struct {
	ClientID  string
	SecretKey string
	BaseURL   string
	HTTP      *http.Client
}

func New(clientID, secretKey, baseURL string) *Client {
	if baseURL == "" {
		baseURL = SandboxURL
	}
	return &Client{
		ClientID:  clientID,
		SecretKey: secretKey,
		BaseURL:   strings.TrimRight(baseURL, "/"),
		HTTP:      &http.Client{Timeout: 15 * time.Second},
	}
}

func (c *Client) Enabled() bool { return c != nil && c.ClientID != "" && c.SecretKey != "" }

// Digest = base64(SHA-256(body mentah)).
func Digest(body []byte) string {
	sum := sha256.Sum256(body)
	return base64.StdEncoding.EncodeToString(sum[:])
}

// Sign menghitung nilai header Signature ("HMACSHA256=...") untuk request POST.
func Sign(clientID, requestID, timestamp, target, digest, secret string) string {
	s := "Client-Id:" + clientID + "\n" +
		"Request-Id:" + requestID + "\n" +
		"Request-Timestamp:" + timestamp + "\n" +
		"Request-Target:" + target + "\n" +
		"Digest:" + digest
	mac := hmac.New(sha256.New, []byte(secret))
	mac.Write([]byte(s))
	return "HMACSHA256=" + base64.StdEncoding.EncodeToString(mac.Sum(nil))
}

// VerifyNotification memeriksa notifikasi DOKU: Client-Id harus milik kita dan Signature cocok.
// target = path URL notifikasi yang didaftarkan di DOKU (mis. /api/v1/payments/doku/notify).
func (c *Client) VerifyNotification(h http.Header, target string, body []byte) bool {
	if !c.Enabled() || h.Get("Client-Id") != c.ClientID {
		return false
	}
	want := Sign(c.ClientID, h.Get("Request-Id"), h.Get("Request-Timestamp"), target, Digest(body), c.SecretKey)
	return subtle.ConstantTimeCompare([]byte(want), []byte(h.Get("Signature"))) == 1
}

// Notification: bagian notifikasi yang kita pakai.
type Notification struct {
	Order struct {
		InvoiceNumber string  `json:"invoice_number"`
		Amount        float64 `json:"amount"`
	} `json:"order"`
	Transaction struct {
		Status string `json:"status"`
	} `json:"transaction"`
}

type Session struct {
	URL       string
	ExpiresAt time.Time
}

type PaymentRequest struct {
	InvoiceNumber string
	Amount        int64 // Rupiah bulat
	DueMinutes    int
	CustomerName  string
	CustomerPhone string
	CallbackURL   string
}

func requestID() string {
	b := make([]byte, 16)
	_, _ = rand.Read(b)
	return hex.EncodeToString(b)
}

// CreatePayment membuat sesi DOKU Checkout dan mengembalikan URL halaman bayar.
func (c *Client) CreatePayment(ctx context.Context, p PaymentRequest) (*Session, error) {
	if !c.Enabled() {
		return nil, errors.New("doku: belum dikonfigurasi")
	}
	body := map[string]any{
		"order": map[string]any{
			"amount":                p.Amount,
			"invoice_number":        p.InvoiceNumber,
			"callback_url_result":   p.CallbackURL,
			"auto_redirect":         true,
			"disable_retry_payment": false,
		},
		"payment":  map[string]any{"payment_due_date": p.DueMinutes},
		"customer": map[string]any{"name": p.CustomerName, "phone": p.CustomerPhone},
	}
	raw, err := json.Marshal(body)
	if err != nil {
		return nil, err
	}

	rid, ts := requestID(), time.Now().UTC().Format("2006-01-02T15:04:05Z")
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, c.BaseURL+checkoutPath, bytes.NewReader(raw))
	if err != nil {
		return nil, err
	}
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Client-Id", c.ClientID)
	req.Header.Set("Request-Id", rid)
	req.Header.Set("Request-Timestamp", ts)
	req.Header.Set("Signature", Sign(c.ClientID, rid, ts, checkoutPath, Digest(raw), c.SecretKey))

	resp, err := c.HTTP.Do(req)
	if err != nil {
		return nil, fmt.Errorf("doku: kirim request: %w", err)
	}
	defer resp.Body.Close()
	respBody, _ := io.ReadAll(io.LimitReader(resp.Body, maxRespBytes))
	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("doku: status %d: %s", resp.StatusCode, truncate(string(respBody), 300))
	}

	var out struct {
		Response struct {
			Payment struct {
				URL string `json:"url"`
			} `json:"payment"`
		} `json:"response"`
	}
	if err := json.Unmarshal(respBody, &out); err != nil || out.Response.Payment.URL == "" {
		return nil, fmt.Errorf("doku: respons tanpa url pembayaran")
	}
	// Kedaluwarsa dihitung dari sisi kita (due minutes), bukan dari format tanggal DOKU.
	return &Session{URL: out.Response.Payment.URL, ExpiresAt: time.Now().Add(time.Duration(p.DueMinutes) * time.Minute)}, nil
}

func truncate(s string, n int) string {
	if len(s) > n {
		return s[:n]
	}
	return s
}
