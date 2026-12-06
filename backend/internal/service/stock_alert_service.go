package service

import (
	"fmt"
	"log"
	"time"

	"cahaya-sayur-backend/internal/model"
	"cahaya-sayur-backend/internal/phone"
	"cahaya-sayur-backend/internal/repository"
)

// StockAlertService: "kabari saya saat stok ada". Nil berarti fitur mati (tanpa gateway WA tidak ada yang bisa dikabari).
type StockAlertService struct {
	repo    repository.StockAlertRepository
	prods   repository.ProductRepository
	wa      WAService
	baseURL string
	// send menjalankan pengiriman; default goroutine agar simpan produk tidak menunggu gateway (tes menggantinya).
	send func(func())
}

func NewStockAlertService(repo repository.StockAlertRepository, prods repository.ProductRepository, wa WAService, baseURL string) *StockAlertService {
	return &StockAlertService{repo: repo, prods: prods, wa: wa, baseURL: baseURL, send: func(f func()) { go f() }}
}

// inStock: produk bervarian dianggap tersedia bila salah satu variannya punya stok.
func inStock(p *model.Product) bool {
	if len(p.Variants) == 0 {
		return p.Stock > 0
	}
	for _, v := range p.Variants {
		if v.Stock > 0 {
			return true
		}
	}
	return false
}

// Subscribe mencatat permintaan; hanya untuk produk yang memang sedang habis.
func (s *StockAlertService) Subscribe(productID uint, whatsapp string) error {
	num := phone.Normalize(whatsapp)
	if len(num) < 10 || len(num) > 15 {
		return invalid("nomor WhatsApp tidak valid")
	}
	p, err := s.prods.FindByID(productID)
	if err != nil {
		return invalid("produk tidak ditemukan")
	}
	if inStock(p) {
		return invalid("stok produk ini sedang tersedia, silakan langsung pesan")
	}
	return s.repo.Create(&model.StockAlert{ProductID: productID, WhatsApp: num, CreatedAt: time.Now()})
}

// ProductSaved dipanggil setelah admin menyimpan produk: bila berubah dari habis ke tersedia, kabari yang menunggu.
// shortcut: stok yang kembali karena pesanan dibatalkan tidak memicu kabar; tambahkan pemicu di sana bila perlu.
func (s *StockAlertService) ProductSaved(before, after *model.Product) {
	if s == nil || inStock(before) || !inStock(after) {
		return
	}
	alerts, err := s.repo.Pending(after.ID)
	if err != nil {
		log.Printf("[Stok Kembali] gagal membaca permintaan produk %d: %v", after.ID, err)
		return
	}
	if len(alerts) == 0 {
		return
	}
	msg := fmt.Sprintf("Kabar baik! *%s* sudah tersedia lagi di Cahaya Sayur AR.", after.Name)
	if s.baseURL != "" {
		msg += "\n\nPesan sekarang: " + s.baseURL + "/produk/" + after.Slug
	}
	s.send(func() {
		for _, a := range alerts {
			// Gagal kirim: tetap menunggu, ikut dikabari saat stok diisi berikutnya.
			if _, _, err := s.wa.SendMessage(a.WhatsApp, msg); err != nil {
				log.Printf("[Stok Kembali] gagal mengabari permintaan %d: %v", a.ID, err)
				continue
			}
			if err := s.repo.MarkNotified(a.ID); err != nil {
				log.Printf("[Stok Kembali] gagal menandai permintaan %d: %v", a.ID, err)
			}
		}
	})
}
