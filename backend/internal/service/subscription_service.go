package service

import (
	"fmt"
	"log"
	"net/url"
	"time"

	"cahaya-sayur-backend/internal/model"
	"cahaya-sayur-backend/internal/repository"
)

// maxActiveSubscriptions membatasi pengingat per akun (cegah spam WA lewat satu akun).
const maxActiveSubscriptions = 5

var weekdayNames = [7]string{"Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"}

// SubscriptionService: pengingat belanja mingguan lewat WA. Nil berarti fitur mati (tanpa gateway WA).
type SubscriptionService struct {
	repo    repository.SubscriptionRepository
	orders  repository.OrderRepository
	wa      WAService
	baseURL string
}

func NewSubscriptionService(repo repository.SubscriptionRepository, orders repository.OrderRepository, wa WAService, baseURL string) *SubscriptionService {
	return &SubscriptionService{repo: repo, orders: orders, wa: wa, baseURL: baseURL}
}

func (s *SubscriptionService) List(userID uint) ([]model.Subscription, error) {
	return s.repo.ListByUser(userID)
}

// Create: pesanan sumber harus pesanan checkout milik akun ini.
func (s *SubscriptionService) Create(userID uint, orderID string, weekday int) (*model.Subscription, error) {
	if weekday < 0 || weekday > 6 {
		return nil, invalid("hari antar tidak valid")
	}
	o, err := s.orders.FindOrderByID(orderID)
	if err != nil || o == nil || o.UserID == nil || *o.UserID != userID {
		return nil, invalid("pesanan tidak ditemukan di akun Anda")
	}
	if dup, err := s.repo.Exists(userID, orderID, weekday); err != nil {
		return nil, err
	} else if dup {
		return nil, invalid("langganan untuk pesanan dan hari ini sudah ada")
	}
	if n, err := s.repo.CountActive(userID); err != nil {
		return nil, err
	} else if n >= maxActiveSubscriptions {
		return nil, invalid("maksimal %d langganan aktif per akun", maxActiveSubscriptions)
	}
	sub := &model.Subscription{UserID: userID, OrderID: orderID, Weekday: weekday, Active: true, CreatedAt: time.Now()}
	if err := s.repo.Create(sub); err != nil {
		return nil, err
	}
	return sub, nil
}

func (s *SubscriptionService) SetActive(userID, id uint, active bool) error {
	if active {
		if n, err := s.repo.CountActive(userID); err != nil {
			return err
		} else if n >= maxActiveSubscriptions {
			return invalid("maksimal %d langganan aktif per akun", maxActiveSubscriptions)
		}
	}
	return s.repo.SetActive(userID, id, active)
}

func (s *SubscriptionService) Delete(userID, id uint) error { return s.repo.Delete(userID, id) }

// RemindDue mengirim pengingat untuk langganan dengan hari antar besok (menurut zona waktu now).
// Langganan yang sudah diingatkan dalam 20 jam terakhir dilewati, jadi aman bila terpanggil dua kali (mis. restart).
func (s *SubscriptionService) RemindDue(now time.Time) {
	if s == nil {
		return
	}
	tomorrow := now.AddDate(0, 0, 1).Weekday()
	due, err := s.repo.Due(int(tomorrow), now.Add(-20*time.Hour))
	if err != nil {
		log.Printf("[Langganan] gagal membaca langganan: %v", err)
		return
	}
	for _, d := range due {
		msg := fmt.Sprintf("Halo %s, besok (%s) jadwal belanja langganan Anda di Cahaya Sayur AR.", d.FullName, weekdayNames[tomorrow])
		if s.baseURL != "" {
			msg += "\n\nPesan lagi isi yang sama (bisa diubah sebelum bayar): " + s.baseURL + "/pesanan-saya?pesan-lagi=" + url.QueryEscape(d.OrderID)
		}
		msg += "\n\nJeda atau hapus langganan di halaman Pesanan Saya."
		if _, _, err := s.wa.SendMessage(d.WhatsApp, msg); err != nil {
			log.Printf("[Langganan] gagal mengingatkan langganan %d: %v", d.ID, err)
			continue // dicoba lagi pada jalan berikutnya hari ini, bila ada
		}
		if err := s.repo.MarkReminded(d.ID, now); err != nil {
			log.Printf("[Langganan] gagal menandai langganan %d: %v", d.ID, err)
		}
	}
}
