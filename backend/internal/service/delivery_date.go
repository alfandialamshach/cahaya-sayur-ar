package service

import (
	"time"

	"cahaya-sayur-backend/internal/model"
)

// Indonesia tidak memakai DST, jadi zona tetap cukup dan tidak bergantung pada tzdata.
var wib = time.FixedZone("WIB", 7*60*60)

// Jam mulai tiap slot antar; harus sama dengan pilihan di checkout.
var slotStarts = map[string]string{"subuh": "05:30", "pagi": "08:30", "sore": "15:30"}

// nextDeliveryDate: tanggal antar paling awal (YYYY-MM-DD) untuk pesanan yang dibuat pada now.
// Kosong bila batas jam slot belum diatur.
func nextDeliveryDate(now time.Time, c model.SlotCutoff) string {
	cut, err := time.Parse("15:04", c.Time)
	if err != nil {
		return ""
	}
	now = now.In(wib)
	days := c.DaysBefore
	if now.Hour()*60+now.Minute() >= cut.Hour()*60+cut.Minute() {
		days++
	}
	return now.AddDate(0, 0, days).Format("2006-01-02")
}

func validateCutoffs(cutoffs map[string]model.SlotCutoff) error {
	for slot, c := range cutoffs {
		start, ok := slotStarts[slot]
		if !ok {
			return invalid("slot antar tidak dikenal")
		}
		t, err := time.Parse("15:04", c.Time)
		if err != nil {
			return invalid("batas jam pesan harus berformat JJ:MM")
		}
		if c.DaysBefore < 0 || c.DaysBefore > 3 {
			return invalid("batas hari pesan harus antara H-0 dan H-3")
		}
		// Batas di hari yang sama tidak boleh melewati jam antar, agar tidak menjanjikan waktu yang sudah lewat.
		if c.DaysBefore == 0 && t.Format("15:04") > start {
			return invalid("batas jam di hari yang sama tidak boleh melewati jam antar %s", start)
		}
	}
	return nil
}
