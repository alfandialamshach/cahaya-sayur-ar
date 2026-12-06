package service

import (
	"errors"
	"net/http"
	"strconv"
	"testing"
	"time"

	"cahaya-sayur-backend/internal/doku"
	"cahaya-sayur-backend/internal/model"
	"cahaya-sayur-backend/internal/repository"
)

type payRepo struct {
	repository.OrderRepository
	order *model.Order
}

func (r *payRepo) FindOrderByID(id string) (*model.Order, error) {
	if r.order == nil || r.order.ID != id {
		return nil, errors.New("not found")
	}
	return r.order, nil
}

// Meniru aturan repo asli: PAID final.
func (r *payRepo) MarkPayment(_ string, status string, _ time.Time) error {
	if r.order.PaymentStatus != model.PaymentPaid {
		r.order.PaymentStatus = status
	}
	return nil
}

func notif(t *testing.T, secret, invoice, status string, amount int, tamper bool) (http.Header, []byte) {
	t.Helper()
	body := []byte(`{"order":{"invoice_number":"` + invoice + `","amount":` + strconv.Itoa(amount) + `},"transaction":{"status":"` + status + `"}}`)
	h := http.Header{}
	h.Set("Client-Id", "MCH-1")
	h.Set("Request-Id", "r1")
	h.Set("Request-Timestamp", "2026-01-01T00:00:00Z")
	h.Set("Signature", doku.Sign("MCH-1", "r1", "2026-01-01T00:00:00Z", "/n", doku.Digest(body), secret))
	if tamper {
		body = append(body, ' ')
	}
	return h, body
}

func TestDokuNotificationMarksPaidOnlyWhenValid(t *testing.T) {
	order := &model.Order{ID: "CS-AR-1", GrandTotal: 25000, PaymentMethod: "DOKU", PaymentStatus: model.PaymentUnpaid}
	svc := NewPaymentService(&payRepo{order: order}, doku.New("MCH-1", "secret", ""), "https://toko.test")

	h, b := notif(t, "salah", "CS-AR-1", "SUCCESS", 25000, false)
	if err := svc.HandleNotification(h, "/n", b); !errors.Is(err, ErrBadSignature) || order.PaymentStatus != model.PaymentUnpaid {
		t.Fatalf("signature salah harus ditolak, got %v status %s", err, order.PaymentStatus)
	}

	h, b = notif(t, "secret", "CS-AR-1", "SUCCESS", 100, false)
	if err := svc.HandleNotification(h, "/n", b); err != nil || order.PaymentStatus != model.PaymentUnpaid {
		t.Fatalf("nominal beda tidak boleh lunas, got %v status %s", err, order.PaymentStatus)
	}

	h, b = notif(t, "secret", "CS-AR-1", "SUCCESS", 25000, false)
	if err := svc.HandleNotification(h, "/n", b); err != nil || order.PaymentStatus != model.PaymentPaid {
		t.Fatalf("harus lunas, got %v status %s", err, order.PaymentStatus)
	}

	h, b = notif(t, "secret", "CS-AR-1", "FAILED", 25000, false)
	_ = svc.HandleNotification(h, "/n", b)
	if order.PaymentStatus != model.PaymentPaid {
		t.Fatal("PAID tidak boleh ditimpa FAILED")
	}
}
