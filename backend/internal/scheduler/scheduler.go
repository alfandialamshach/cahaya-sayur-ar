package scheduler

import (
	"log"
	"time"

	"cahaya-sayur-backend/internal/service"
)

type MidnightScheduler struct {
	reportService service.ReportService
	waService     service.WAService
	ownerNumber   string
	stopChan      chan struct{}
}

func NewMidnightScheduler(reportService service.ReportService, waService service.WAService, ownerNumber string) *MidnightScheduler {
	return &MidnightScheduler{
		reportService: reportService,
		waService:     waService,
		ownerNumber:   ownerNumber,
		stopChan:      make(chan struct{}),
	}
}

func (s *MidnightScheduler) Start() {
	go func() {
		log.Printf("[Scheduler] Scheduler Laporan Otomatis Jam 12 Malam (00:00 WIB) AKTIF. Target WA Pemilik: %s", s.ownerNumber)

		for {
			loc, err := time.LoadLocation("Asia/Jakarta")
			if err != nil {
				loc = time.FixedZone("WIB", 7*3600)
			}

			now := time.Now().In(loc)
			nextMidnight := time.Date(now.Year(), now.Month(), now.Day()+1, 0, 0, 0, 0, loc)
			duration := nextMidnight.Sub(now)

			log.Printf("[Scheduler] Laporan tutup buku berikutnya dalam %v (Pukul %s)",
				duration.Round(time.Minute), nextMidnight.Format("02 Jan 2006 15:04:05"))

			select {
			case <-time.After(duration):
				s.ExecuteMidnightReport()
			case <-s.stopChan:
				log.Println("[Scheduler] Scheduler dihentikan.")
				return
			}
		}
	}()
}

func (s *MidnightScheduler) Stop() {
	close(s.stopChan)
}

func (s *MidnightScheduler) ExecuteMidnightReport() {
	log.Println("[Scheduler] Menjalankan rekapan tutup buku jam 12 malam...")

	loc, err := time.LoadLocation("Asia/Jakarta")
	if err != nil {
		loc = time.FixedZone("WIB", 7*3600)
	}

	// Tanggal hari yang baru saja selesai (kemarin jika tepat jam 00:00)
	targetDate := time.Now().In(loc).Add(-1 * time.Minute)

	summary, err := s.reportService.GetDailySummary(targetDate)
	if err != nil {
		log.Printf("[Scheduler - Error] Gagal menghitung ringkasan harian: %v", err)
		return
	}

	success, msg, err := s.waService.SendMessage(s.ownerNumber, summary.FormattedWAMessage)
	if err != nil {
		log.Printf("[Scheduler - Warning] Pengiriman WA ke %s gagal: %v", s.ownerNumber, err)
	} else if success {
		log.Printf("[Scheduler - Sukses] Rekapan harian berhasil terkirim ke WA pemilik (%s): %s", s.ownerNumber, msg)
	}
}

