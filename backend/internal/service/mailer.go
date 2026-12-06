package service

import (
	"errors"
	"fmt"
	"mime"
	"net/mail"
	"net/smtp"
	"strings"

	"cahaya-sayur-backend/internal/config"
)

// Mailer mengirim email teks biasa.
type Mailer interface {
	Send(to, subject, body string) error
}

type smtpMailer struct {
	addr     string
	host     string
	user     string
	password string
	from     string // alamat telanjang untuk amplop SMTP
	fromHdr  string // nilai header From (boleh memuat nama tampilan)
}

// NewSMTPMailer membaca SMTP_* dari config. Mengembalikan nil bila SMTP_HOST kosong (email nonaktif).
// shortcut: smtp.SendMail tanpa timeout koneksi dan hanya STARTTLS (port 587); port 465 (TLS langsung) tidak didukung.
func NewSMTPMailer(cfg *config.Config) Mailer {
	if cfg.SMTPHost == "" {
		return nil
	}
	addr, err := mail.ParseAddress(cfg.SMTPFrom)
	if err != nil {
		return nil // config.fromEnv sudah menolak SMTP_FROM yang tidak valid; jaga-jaga
	}
	return &smtpMailer{
		addr:     cfg.SMTPHost + ":" + cfg.SMTPPort,
		host:     cfg.SMTPHost,
		user:     cfg.SMTPUser,
		password: cfg.SMTPPassword,
		from:     addr.Address,
		fromHdr:  addr.String(),
	}
}

func (m *smtpMailer) Send(to, subject, body string) error {
	rcpt, err := mail.ParseAddress(to)
	if err != nil || strings.ContainsAny(to, "\r\n") {
		return errors.New("alamat tujuan email tidak valid")
	}
	msg := fmt.Sprintf("From: %s\r\nTo: %s\r\nSubject: %s\r\nMIME-Version: 1.0\r\nContent-Type: text/plain; charset=UTF-8\r\n\r\n%s\r\n",
		m.fromHdr, rcpt.Address, mime.QEncoding.Encode("utf-8", subject), strings.ReplaceAll(body, "\n", "\r\n"))

	var auth smtp.Auth
	if m.user != "" {
		auth = smtp.PlainAuth("", m.user, m.password, m.host) // PlainAuth menolak koneksi tanpa TLS (kecuali localhost)
	}
	return smtp.SendMail(m.addr, auth, m.from, []string{rcpt.Address}, []byte(msg))
}
