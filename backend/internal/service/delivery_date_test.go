package service

import (
	"testing"
	"time"

	"cahaya-sayur-backend/internal/model"
)

func TestNextDeliveryDate(t *testing.T) {
	at := func(hour, min int) time.Time { return time.Date(2026, 12, 31, hour, min, 0, 0, wib) }
	cases := []struct {
		name string
		now  time.Time
		c    model.SlotCutoff
		want string
	}{
		{"sebelum batas hari sama", at(7, 59), model.SlotCutoff{Time: "08:00"}, "2026-12-31"},
		{"tepat batas sudah lewat", at(8, 0), model.SlotCutoff{Time: "08:00"}, "2027-01-01"},
		{"H-1 sebelum batas", at(20, 0), model.SlotCutoff{Time: "21:00", DaysBefore: 1}, "2027-01-01"},
		{"H-1 lewat batas", at(22, 0), model.SlotCutoff{Time: "21:00", DaysBefore: 1}, "2027-01-02"},
		{"jam server UTC dihitung sebagai WIB", at(7, 0).UTC(), model.SlotCutoff{Time: "08:00"}, "2026-12-31"},
		{"belum diatur", at(7, 0), model.SlotCutoff{}, ""},
	}
	for _, tc := range cases {
		if got := nextDeliveryDate(tc.now, tc.c); got != tc.want {
			t.Errorf("%s: got %q, want %q", tc.name, got, tc.want)
		}
	}
}

func TestValidateCutoffs(t *testing.T) {
	ok := map[string]model.SlotCutoff{"subuh": {Time: "21:00", DaysBefore: 1}, "sore": {Time: "12:00"}}
	if err := validateCutoffs(ok); err != nil {
		t.Fatal(err)
	}
	for name, bad := range map[string]map[string]model.SlotCutoff{
		"slot asing":          {"malam": {Time: "08:00"}},
		"format jam":          {"pagi": {Time: "8 pagi"}},
		"hari negatif":        {"pagi": {Time: "08:00", DaysBefore: -1}},
		"lewat jam antar H-0": {"subuh": {Time: "21:00"}},
	} {
		if validateCutoffs(bad) == nil {
			t.Errorf("%s: seharusnya ditolak", name)
		}
	}
}

type fakeSettingRepo struct{ settings model.StoreSettings }

func (r *fakeSettingRepo) Get() (*model.StoreSettings, error) { s := r.settings; return &s, nil }
func (r *fakeSettingRepo) Update(s *model.StoreSettings) error {
	r.settings = *s
	return nil
}

func TestSettingsExposeDatesOnlyWhenOpen(t *testing.T) {
	repo := &fakeSettingRepo{}
	svc := NewSettingService(repo)
	cutoffs := map[string]model.SlotCutoff{"pagi": {Time: "07:00"}}
	if _, err := svc.UpdateStoreSettings(model.UpdateStoreSettingsRequest{DeliveryCutoffs: &cutoffs}); err != nil {
		t.Fatal(err)
	}
	got, _ := svc.GetStoreSettings()
	if got.NextDeliveryDates["pagi"] == "" || len(got.NextDeliveryDates) != 1 {
		t.Fatalf("tanggal antar: %v", got.NextDeliveryDates)
	}

	closed := true
	if _, err := svc.UpdateStoreSettings(model.UpdateStoreSettingsRequest{IsClosed: &closed}); err != nil {
		t.Fatal(err)
	}
	if got, _ = svc.GetStoreSettings(); len(got.NextDeliveryDates) != 0 || len(got.DeliveryCutoffs) != 1 {
		t.Fatalf("saat libur tanpa tanggal dan batas jam tetap tersimpan: %+v", got)
	}
}
