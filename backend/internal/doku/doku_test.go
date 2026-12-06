package doku

import (
	"context"
	"io"
	"net/http"
	"net/http/httptest"
	"testing"
)

// Vektor dari dokumentasi DOKU tidak memuat secret, jadi tes ini memastikan konsistensi bentuk string-to-sign.
func TestSignAndVerifyNotification(t *testing.T) {
	c := New("MCH-1", "secret", "")
	body := []byte(`{"order":{"invoice_number":"CS-AR-X","amount":20000},"transaction":{"status":"SUCCESS"}}`)
	h := http.Header{}
	h.Set("Client-Id", "MCH-1")
	h.Set("Request-Id", "req-1")
	h.Set("Request-Timestamp", "2026-01-01T00:00:00Z")
	h.Set("Signature", Sign("MCH-1", "req-1", "2026-01-01T00:00:00Z", "/api/v1/payments/doku/notify", Digest(body), "secret"))

	if !c.VerifyNotification(h, "/api/v1/payments/doku/notify", body) {
		t.Fatal("signature valid ditolak")
	}
	if c.VerifyNotification(h, "/api/v1/payments/doku/notify", append(body, ' ')) {
		t.Fatal("body diubah harus ditolak")
	}
	if c.VerifyNotification(h, "/lain", body) {
		t.Fatal("target berbeda harus ditolak")
	}
	h.Set("Client-Id", "MCH-2")
	if c.VerifyNotification(h, "/api/v1/payments/doku/notify", body) {
		t.Fatal("client id asing harus ditolak")
	}
}

func TestCreatePaymentSignsRequestAndParsesURL(t *testing.T) {
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		body, _ := io.ReadAll(r.Body)
		want := Sign("MCH-1", r.Header.Get("Request-Id"), r.Header.Get("Request-Timestamp"), "/checkout/v1/payment", Digest(body), "secret")
		if r.URL.Path != "/checkout/v1/payment" || r.Header.Get("Signature") != want {
			w.WriteHeader(http.StatusUnauthorized)
			return
		}
		_, _ = w.Write([]byte(`{"message":["SUCCESS"],"response":{"payment":{"url":"https://pay.example/abc"}}}`))
	}))
	defer srv.Close()

	s, err := New("MCH-1", "secret", srv.URL).CreatePayment(context.Background(), PaymentRequest{
		InvoiceNumber: "CS-AR-X", Amount: 20000, DueMinutes: 60, CustomerName: "Budi",
	})
	if err != nil || s.URL != "https://pay.example/abc" {
		t.Fatalf("got %v %v", s, err)
	}
}
