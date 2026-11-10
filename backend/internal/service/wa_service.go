package service

import (
	"bytes"
	"encoding/json"
	"fmt"
	"log"
	"net/http"
	"net/url"
	"strings"
	"time"
)

type WAService interface {
	SendMessage(targetNumber string, message string) (bool, string, error)
	GetWhatsAppWebURL(targetNumber string, message string) string
}

type waService struct {
	gatewayURL   string
	gatewayToken string
	httpClient   *http.Client
}

func NewWAService(gatewayURL, gatewayToken string) WAService {
	return &waService{
		gatewayURL:   gatewayURL,
		gatewayToken: gatewayToken,
		httpClient: &http.Client{
			Timeout: 10 * time.Second,
		},
	}
}

func (s *waService) SendMessage(targetNumber string, message string) (bool, string, error) {
	cleanNumber := sanitizePhoneNumber(targetNumber)
	if cleanNumber == "" {
		return false, "", fmt.Errorf("nomor tujuan WhatsApp tidak valid: %s", targetNumber)
	}

	// 1. Jika gatewayURL tidak dikonfigurasi, simulasikan & log dengan rapi
	if s.gatewayURL == "" {
		log.Printf("[WA Service - Simulasi/Ready] Gateway URL belum diset. Rekapan siap dikirim ke WA: %s", cleanNumber)
		return true, fmt.Sprintf("Rekapan siap dikirim ke nomor %s (Gateway URL belum dikonfigurasi)", cleanNumber), nil
	}

	// 2. Jika gatewayURL ada (misal Baileys container atau Fonnte/Wablas)
	payload := map[string]interface{}{
		"target":  cleanNumber,
		"phone":   cleanNumber,
		"message": message,
	}

	jsonBytes, err := json.Marshal(payload)
	if err != nil {
		return false, "", err
	}

	req, err := http.NewRequest("POST", s.gatewayURL, bytes.NewBuffer(jsonBytes))
	if err != nil {
		return false, "", err
	}

	req.Header.Set("Content-Type", "application/json")
	if s.gatewayToken != "" {
		req.Header.Set("Authorization", s.gatewayToken)
	}

	resp, err := s.httpClient.Do(req)
	if err != nil {
		log.Printf("[WA Service - Error] Gagal menghubungi gateway WA: %v", err)
		return false, "", fmt.Errorf("gagal terhubung ke gateway WhatsApp: %w", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode >= 200 && resp.StatusCode < 300 {
		log.Printf("[WA Service] Berhasil mengirim pesan WhatsApp ke: %s", cleanNumber)
		return true, fmt.Sprintf("Pesan WhatsApp berhasil dikirim ke %s", cleanNumber), nil
	}

	return false, "", fmt.Errorf("gateway WhatsApp mengembalikan status: %d", resp.StatusCode)
}

func (s *waService) GetWhatsAppWebURL(targetNumber string, message string) string {
	cleanNumber := sanitizePhoneNumber(targetNumber)
	encodedText := url.QueryEscape(message)
	return fmt.Sprintf("https://wa.me/%s?text=%s", cleanNumber, encodedText)
}

func sanitizePhoneNumber(phone string) string {
	var sb strings.Builder
	for _, ch := range phone {
		if ch >= '0' && ch <= '9' {
			sb.WriteRune(ch)
		}
	}

	num := sb.String()
	if strings.HasPrefix(num, "0") {
		num = "62" + num[1:]
	} else if !strings.HasPrefix(num, "62") && len(num) > 8 {
		num = "62" + num
	}

	return num
}

