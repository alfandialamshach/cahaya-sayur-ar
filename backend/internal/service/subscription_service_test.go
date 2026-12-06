package service

import (
	"errors"
	"strings"
	"testing"
	"time"

	"cahaya-sayur-backend/internal/model"
	"cahaya-sayur-backend/internal/repository"
)

type fakeSubRepo struct {
	repository.SubscriptionRepository
	active   int64
	exists   bool
	created  []model.Subscription
	due      []model.SubscriptionDue
	dueDay   int
	reminded []uint
}

func (r *fakeSubRepo) CountActive(uint) (int64, error)        { return r.active, nil }
func (r *fakeSubRepo) Exists(uint, string, int) (bool, error) { return r.exists, nil }
func (r *fakeSubRepo) Create(s *model.Subscription) error {
	r.created = append(r.created, *s)
	return nil
}
func (r *fakeSubRepo) SetActive(uint, uint, bool) error { return nil }
func (r *fakeSubRepo) MarkReminded(id uint, _ time.Time) error {
	r.reminded = append(r.reminded, id)
	return nil
}
func (r *fakeSubRepo) Due(day int, _ time.Time) ([]model.SubscriptionDue, error) {
	r.dueDay = day
	return r.due, nil
}

type subOrderRepo struct {
	repository.OrderRepository
}

func (subOrderRepo) FindOrderByID(id string) (*model.Order, error) {
	owner := uint(7)
	if id == "MILIK-7" {
		return &model.Order{ID: id, UserID: &owner}, nil
	}
	if id == "TAMU" {
		return &model.Order{ID: id}, nil
	}
	return nil, errors.New("not found")
}

func TestSubscriptionCreateValidates(t *testing.T) {
	var inv *ErrInvalid
	cases := map[string]struct {
		repo    *fakeSubRepo
		order   string
		weekday int
	}{
		"hari tidak valid":       {&fakeSubRepo{}, "MILIK-7", 7},
		"pesanan akun lain/tamu": {&fakeSubRepo{}, "TAMU", 1},
		"pesanan tidak ada":      {&fakeSubRepo{}, "X", 1},
		"ganda":                  {&fakeSubRepo{exists: true}, "MILIK-7", 1},
		"melebihi batas":         {&fakeSubRepo{active: maxActiveSubscriptions}, "MILIK-7", 1},
	}
	for name, c := range cases {
		s := NewSubscriptionService(c.repo, subOrderRepo{}, &fakeWA{}, "")
		if _, err := s.Create(7, c.order, c.weekday); !errors.As(err, &inv) {
			t.Errorf("%s: want ErrInvalid, got %v", name, err)
		}
	}
	repo := &fakeSubRepo{}
	sub, err := NewSubscriptionService(repo, subOrderRepo{}, &fakeWA{}, "").Create(7, "MILIK-7", 1)
	if err != nil || !sub.Active || len(repo.created) != 1 {
		t.Fatalf("langganan sah harus dibuat aktif: %+v %v", sub, err)
	}
}

func TestSubscriptionResumeRespectsLimit(t *testing.T) {
	s := NewSubscriptionService(&fakeSubRepo{active: maxActiveSubscriptions}, subOrderRepo{}, &fakeWA{}, "")
	var inv *ErrInvalid
	if err := s.SetActive(7, 1, true); !errors.As(err, &inv) {
		t.Errorf("melanjutkan melebihi batas harus ditolak: %v", err)
	}
	if err := s.SetActive(7, 1, false); err != nil {
		t.Errorf("menjeda selalu boleh: %v", err)
	}
}

func TestRemindDueTargetsTomorrowAndMarks(t *testing.T) {
	sat := time.Date(2026, 12, 5, 17, 0, 0, 0, time.UTC) // Sabtu -> hari antar besok Minggu (0)
	repo := &fakeSubRepo{due: []model.SubscriptionDue{
		{Subscription: model.Subscription{ID: 1, OrderID: "CS-AR-1"}, FullName: "Siti", WhatsApp: "0812"},
		{Subscription: model.Subscription{ID: 2, OrderID: "CS-AR-2"}, FullName: "Budi", WhatsApp: "0813"},
	}}
	wa := &fakeWA{}
	NewSubscriptionService(repo, subOrderRepo{}, wa, "https://toko.test").RemindDue(sat)
	if repo.dueDay != 0 {
		t.Errorf("harus mencari langganan hari Minggu, got %d", repo.dueDay)
	}
	if len(wa.msgs) != 2 || !strings.Contains(wa.msgs[0], "Halo Siti, besok (Minggu)") ||
		!strings.Contains(wa.msgs[0], "https://toko.test/pesanan-saya?pesan-lagi=CS-AR-1") {
		t.Fatalf("pesan pengingat salah: %q", wa.msgs)
	}
	if len(repo.reminded) != 2 {
		t.Errorf("yang terkirim harus ditandai: %v", repo.reminded)
	}

	repo = &fakeSubRepo{due: repo.due[:1]}
	NewSubscriptionService(repo, subOrderRepo{}, &fakeWA{err: errors.New("mati")}, "").RemindDue(sat)
	if len(repo.reminded) != 0 {
		t.Error("gagal kirim tidak boleh ditandai")
	}
	var nilSvc *SubscriptionService
	nilSvc.RemindDue(sat)
}
