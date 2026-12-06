package service

import (
	"context"
	"encoding/json"
	"errors"
	"log/slog"
	"math"
	"net/http"
	"strings"
	"time"

	"cahaya-sayur-backend/internal/doku"
	"cahaya-sayur-backend/internal/model"
	"cahaya-sayur-backend/internal/phone"
	"cahaya-sayur-backend/internal/repository"
)

const paymentDueMinutes = 60

var ErrBadSignature = errors.New("signature notifikasi tidak valid")

type PaymentService interface {
	Enabled() bool
	// CreatePayment mengembalikan URL halaman bayar DOKU; memakai ulang sesi yang belum kedaluwarsa.
	CreatePayment(ctx context.Context, orderID, whatsapp string) (string, error)
	// HandleNotification memverifikasi notifikasi DOKU lalu memperbarui status bayar.
	// ErrBadSignature = tolak (401); error lain = gagal sementara, DOKU akan mengirim ulang (500).
	HandleNotification(h http.Header, target string, body []byte) error
}

type paymentService struct {
	orders  repository.OrderRepository
	client  *doku.Client
	baseURL string // alamat situs untuk halaman hasil
}

func NewPaymentService(orders repository.OrderRepository, client *doku.Client, appBaseURL string) PaymentService {
	return &paymentService{orders: orders, client: client, baseURL: appBaseURL}
}

func (s *paymentService) Enabled() bool { return s.client.Enabled() }

func (s *paymentService) CreatePayment(ctx context.Context, orderID, whatsapp string) (string, error) {
	if !s.Enabled() {
		return "", invalid("pembayaran online belum tersedia")
	}
	order, err := s.orders.FindOrderByID(orderID)
	if err != nil || order == nil || !samePhone(order.WhatsApp, whatsapp) {
		return "", invalid("pesanan tidak ditemukan")
	}
	switch {
	case !strings.EqualFold(order.PaymentMethod, model.PaymentMethodDoku):
		return "", invalid("pesanan ini tidak memakai pembayaran online")
	case order.PaymentStatus == model.PaymentPaid:
		return "", invalid("pesanan ini sudah dibayar")
	case order.Status == model.StatusDibatalkan || order.Status == model.StatusSelesai:
		return "", invalid("pesanan sudah ditutup")
	}
	if order.PaymentURL != "" && order.PaymentExpiresAt != nil && time.Now().Before(order.PaymentExpiresAt.Add(-time.Minute)) {
		return order.PaymentURL, nil
	}

	sess, err := s.client.CreatePayment(ctx, doku.PaymentRequest{
		InvoiceNumber: order.ID,
		Amount:        int64(math.Round(order.GrandTotal)),
		DueMinutes:    paymentDueMinutes,
		CustomerName:  order.FullName,
		CustomerPhone: phone.Normalize(order.WhatsApp),
		CallbackURL:   s.baseURL + "/lacak?id=" + order.ID,
	})
	if err != nil {
		return "", err
	}
	if err := s.orders.SetPaymentSession(order.ID, sess.URL, sess.ExpiresAt); err != nil {
		return "", err
	}
	return sess.URL, nil
}

func (s *paymentService) HandleNotification(h http.Header, target string, body []byte) error {
	if !s.client.VerifyNotification(h, target, body) {
		return ErrBadSignature
	}
	var n doku.Notification
	if err := json.Unmarshal(body, &n); err != nil {
		slog.Warn("doku: notifikasi tidak terbaca", "err", err)
		return nil // signature sah tapi isi tidak dikenal; jangan diulang terus oleh DOKU
	}
	order, err := s.orders.FindOrderByID(n.Order.InvoiceNumber)
	if err != nil || order == nil {
		slog.Warn("doku: notifikasi untuk pesanan tak dikenal", "invoice", n.Order.InvoiceNumber)
		return nil
	}

	switch strings.ToUpper(n.Transaction.Status) {
	case doku.StatusSuccess:
		if int64(math.Round(n.Order.Amount)) != int64(math.Round(order.GrandTotal)) {
			slog.Error("doku: nominal tidak cocok, tidak ditandai lunas", "order", order.ID, "paid", n.Order.Amount, "total", order.GrandTotal)
			return nil
		}
		if err := s.orders.MarkPayment(order.ID, model.PaymentPaid, time.Now()); err != nil {
			slog.Error("doku: gagal menandai lunas", "order", order.ID, "err", err)
			return err
		}
		if order.Status == model.StatusDibatalkan {
			slog.Error("doku: pembayaran masuk untuk pesanan dibatalkan; perlu refund manual", "order", order.ID)
		}
	case doku.StatusFailed:
		if err := s.orders.MarkPayment(order.ID, model.PaymentFailed, time.Now()); err != nil {
			slog.Error("doku: gagal mencatat kegagalan bayar", "order", order.ID, "err", err)
			return err
		}
	}
	return nil
}
