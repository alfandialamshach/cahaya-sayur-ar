package service

import (
	"errors"
	"strings"
	"testing"

	"cahaya-sayur-backend/internal/model"
	"cahaya-sayur-backend/internal/repository"
)

type fakeWA struct {
	WAService
	to, msgs []string
	err      error
}

func (f *fakeWA) SendMessage(to, msg string) (bool, string, error) {
	f.to = append(f.to, to)
	f.msgs = append(f.msgs, msg)
	return f.err == nil, "", f.err
}

type statusRepo struct {
	repository.OrderRepository
	failUpdate bool
}

func (r *statusRepo) UpdateOrderStatus(string, model.OrderStatus) error {
	if r.failUpdate {
		return errors.New("transisi tidak sah")
	}
	return nil
}

func (r *statusRepo) FindOrderByID(id string) (*model.Order, error) {
	return &model.Order{ID: id, FullName: "Siti", WhatsApp: "0812-3456-7890", DeliveryTime: "05:30 - 07:00 WIB"}, nil
}

func (r *statusRepo) UpdateHajatanOrderStatus(string, model.OrderStatus) error { return nil }

func (r *statusRepo) FindHajatanOrderByID(id string) (*model.HajatanOrder, error) {
	return &model.HajatanOrder{ID: id, FullName: "Budi", WhatsApp: "081111"}, nil
}

func notifySvc(repo *statusRepo, wa *fakeWA) OrderService {
	n := NewStatusNotifier(wa, "https://toko.test")
	n.send = func(f func()) { f() } // sinkron agar tes deterministik
	return NewOrderService(repo, nil, nil, n, nil)
}

func TestUpdateOrderStatusNotifiesBuyer(t *testing.T) {
	cases := []struct {
		status model.OrderStatus
		want   string // "" = tidak ada pesan
	}{
		{model.StatusDiproses, "sedang kami siapkan dan akan diantar pada slot 05:30 - 07:00 WIB"},
		{model.StatusSelesai, "sudah selesai"},
		{model.StatusDibatalkan, "dibatalkan"},
		{model.StatusPending, ""},
	}
	for _, c := range cases {
		wa := &fakeWA{}
		if err := notifySvc(&statusRepo{}, wa).UpdateOrderStatus("CS-AR-X1", c.status); err != nil {
			t.Fatalf("%s: %v", c.status, err)
		}
		if c.want == "" {
			if len(wa.msgs) != 0 {
				t.Errorf("%s: tidak boleh mengirim pesan, terkirim %q", c.status, wa.msgs)
			}
			continue
		}
		if len(wa.msgs) != 1 || wa.to[0] != "0812-3456-7890" {
			t.Fatalf("%s: want 1 pesan ke pembeli, got to=%v msgs=%v", c.status, wa.to, wa.msgs)
		}
		m := wa.msgs[0]
		if !strings.Contains(m, "Halo Siti") || !strings.Contains(m, "CS-AR-X1") || !strings.Contains(m, c.want) {
			t.Errorf("%s: isi pesan salah: %q", c.status, m)
		}
		if !strings.Contains(m, "https://toko.test/lacak?id=CS-AR-X1") {
			t.Errorf("%s: tautan lacak hilang: %q", c.status, m)
		}
	}
}

func TestUpdateOrderStatusNoMessageWhenUpdateFails(t *testing.T) {
	wa := &fakeWA{}
	if err := notifySvc(&statusRepo{failUpdate: true}, wa).UpdateOrderStatus("CS-AR-X1", model.StatusSelesai); err == nil {
		t.Fatal("error repo harus diteruskan")
	}
	if len(wa.msgs) != 0 {
		t.Errorf("status gagal diubah, pembeli tidak boleh dikabari: %q", wa.msgs)
	}
}

func TestUpdateOrderStatusSucceedsWhenWAFails(t *testing.T) {
	wa := &fakeWA{err: errors.New("gateway mati")}
	if err := notifySvc(&statusRepo{}, wa).UpdateOrderStatus("CS-AR-X1", model.StatusSelesai); err != nil {
		t.Errorf("gagal kirim WA tidak boleh menggagalkan perubahan status: %v", err)
	}
}

func TestUpdateHajatanStatusNotifiesBuyer(t *testing.T) {
	wa := &fakeWA{}
	if err := notifySvc(&statusRepo{}, wa).UpdateHajatanOrderStatus("HAJATAN-Y2", model.StatusDiproses); err != nil {
		t.Fatal(err)
	}
	if len(wa.msgs) != 1 || wa.to[0] != "081111" || !strings.Contains(wa.msgs[0], "HAJATAN-Y2") || strings.Contains(wa.msgs[0], "slot") {
		t.Errorf("pesan hajatan salah: to=%v msgs=%q", wa.to, wa.msgs)
	}
}

func TestNilNotifierSendsNothing(t *testing.T) {
	if err := NewOrderService(&statusRepo{}, nil, nil, nil, nil).UpdateOrderStatus("CS-AR-X1", model.StatusSelesai); err != nil {
		t.Fatal(err)
	}
}
