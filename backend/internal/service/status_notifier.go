package service

import (
	"fmt"
	"log"
	"net/url"

	"cahaya-sayur-backend/internal/model"
)

// StatusNotifier mengabari pembeli lewat WhatsApp saat admin mengubah status pesanan.
type StatusNotifier struct {
	wa      WAService
	baseURL string
	// send menjalankan pengiriman; default goroutine agar respons admin tidak menunggu gateway (tes menggantinya).
	send func(func())
}

// NewStatusNotifier: baseURL dipakai untuk tautan lacak (kosong = tanpa tautan).
func NewStatusNotifier(wa WAService, baseURL string) *StatusNotifier {
	return &StatusNotifier{wa: wa, baseURL: baseURL, send: func(f func()) { go f() }}
}

// statusMessage mengembalikan teks pesan, atau "" bila status itu tidak perlu dikabarkan.
func (n *StatusNotifier) statusMessage(name, id string, status model.OrderStatus, deliveryTime string) string {
	var body string
	switch status {
	case model.StatusDiproses:
		body = fmt.Sprintf("Halo %s, pesanan *%s* sedang kami siapkan", name, id)
		if deliveryTime != "" {
			body += " dan akan diantar pada slot " + deliveryTime
		}
		body += "."
	case model.StatusSelesai:
		body = fmt.Sprintf("Halo %s, pesanan *%s* sudah selesai. Terima kasih sudah belanja di Cahaya Sayur AR!", name, id)
	case model.StatusDibatalkan:
		body = fmt.Sprintf("Halo %s, pesanan *%s* dibatalkan. Balas pesan ini bila ada pertanyaan.", name, id)
	default:
		return ""
	}
	if n.baseURL != "" {
		body += "\n\nLacak pesanan: " + n.baseURL + "/lacak?id=" + url.QueryEscape(id)
	}
	return body
}

// notify mengirim pesan di latar; gagal kirim hanya dicatat, status pesanan tetap berubah.
func (n *StatusNotifier) notify(whatsapp, name, id string, status model.OrderStatus, deliveryTime string) {
	if n == nil {
		return
	}
	msg := n.statusMessage(name, id, status, deliveryTime)
	if msg == "" {
		return
	}
	n.send(func() {
		if _, _, err := n.wa.SendMessage(whatsapp, msg); err != nil {
			log.Printf("[WA Status] gagal mengabari pesanan %s (%s): %v", id, status, err)
		}
	})
}
