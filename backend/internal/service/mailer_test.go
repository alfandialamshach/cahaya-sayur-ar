package service

import (
	"bufio"
	"net"
	"strings"
	"testing"

	"cahaya-sayur-backend/internal/config"
)

// fakeSMTP menerima satu sesi SMTP polos (tanpa TLS/auth) dan mengirim isi pesan lewat channel.
func fakeSMTP(t *testing.T) (addr string, got <-chan string) {
	t.Helper()
	ln, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { ln.Close() })
	ch := make(chan string, 1)
	go func() {
		conn, err := ln.Accept()
		if err != nil {
			return
		}
		defer conn.Close()
		rd := bufio.NewReader(conn)
		say := func(s string) { conn.Write([]byte(s + "\r\n")) }
		say("220 fake ready")
		var data strings.Builder
		inData := false
		for {
			line, err := rd.ReadString('\n')
			if err != nil {
				return
			}
			line = strings.TrimRight(line, "\r\n")
			switch {
			case inData && line == ".":
				inData = false
				ch <- data.String()
				say("250 queued")
			case inData:
				data.WriteString(line + "\n")
			case strings.HasPrefix(line, "EHLO"), strings.HasPrefix(line, "HELO"):
				say("250 fake")
			case line == "DATA":
				inData = true
				say("354 go")
			case line == "QUIT":
				say("221 bye")
				return
			default:
				say("250 ok")
			}
		}
	}()
	return ln.Addr().String(), ch
}

func TestSMTPMailerSendsWellFormedMail(t *testing.T) {
	addr, got := fakeSMTP(t)
	m := &smtpMailer{addr: addr, host: "127.0.0.1", from: "no-reply@toko.test", fromHdr: `"Cahaya Sayur" <no-reply@toko.test>`}

	if err := m.Send("siti@example.com", "Atur ulang kata sandi Cahaya Sayur", "Halo Siti,\nbuka tautan ini."); err != nil {
		t.Fatal(err)
	}
	msg := <-got
	for _, want := range []string{
		`From: "Cahaya Sayur" <no-reply@toko.test>`,
		"To: siti@example.com",
		"Content-Type: text/plain; charset=UTF-8",
		"Halo Siti,",
		"buka tautan ini.",
	} {
		if !strings.Contains(msg, want) {
			t.Errorf("pesan tidak memuat %q:\n%s", want, msg)
		}
	}
	if !strings.Contains(msg, "Subject: ") {
		t.Errorf("subject harus ada:\n%s", msg)
	}
}

func TestSMTPMailerRejectsHeaderInjectionInRecipient(t *testing.T) {
	addr, got := fakeSMTP(t)
	m := &smtpMailer{addr: addr, host: "127.0.0.1", from: "no-reply@toko.test", fromHdr: "no-reply@toko.test"}

	for _, to := range []string{
		"siti@example.com\r\nBcc: penyerang@example.com",
		"siti@example.com\nBcc: penyerang@example.com",
		"bukan-email",
		"",
	} {
		if err := m.Send(to, "x", "y"); err == nil {
			t.Errorf("tujuan %q harus ditolak", to)
		}
	}
	select {
	case msg := <-got:
		t.Errorf("tidak boleh ada email terkirim untuk tujuan tidak valid:\n%s", msg)
	default:
	}
}

func TestSMTPMailerSubjectWithNonASCIIIsEncoded(t *testing.T) {
	addr, got := fakeSMTP(t)
	m := &smtpMailer{addr: addr, host: "127.0.0.1", from: "no-reply@toko.test", fromHdr: "no-reply@toko.test"}
	if err := m.Send("siti@example.com", "Kata sandi Anda — Cahaya Sayur\r\nBcc: x@y.z", "isi"); err != nil {
		t.Fatal(err)
	}
	msg := <-got
	if strings.Contains(msg, "\nBcc:") {
		t.Errorf("CR/LF di subject tidak boleh menyisipkan header baru:\n%s", msg)
	}
	if !strings.Contains(msg, "=?utf-8?") {
		t.Errorf("subject non-ASCII harus dikode RFC 2047:\n%s", msg)
	}
}

func TestNewSMTPMailerDisabledWithoutHost(t *testing.T) {
	if m := NewSMTPMailer(&config.Config{}); m != nil {
		t.Error("tanpa SMTP_HOST, pengirim harus nil (email nonaktif)")
	}
	m := NewSMTPMailer(&config.Config{SMTPHost: "smtp.example.com", SMTPPort: "587", SMTPFrom: "Toko <no-reply@toko.test>"})
	if m == nil {
		t.Fatal("dengan SMTP_HOST dan SMTP_FROM sah, pengirim harus ada")
	}
}
