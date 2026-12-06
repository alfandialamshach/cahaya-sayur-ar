package totp

import (
	"testing"
	"time"
)

// Vektor uji resmi RFC 6238 (lampiran B, SHA-1, rahasia ASCII "12345678901234567890"); 6 digit terakhir dari kode 8 digit.
var secret = []byte("12345678901234567890")

func TestAtMatchesRFC6238Vectors(t *testing.T) {
	for unix, want := range map[int64]string{
		59:          "287082",
		1111111109:  "081804",
		1111111111:  "050471",
		1234567890:  "005924",
		2000000000:  "279037",
		20000000000: "353130",
	} {
		if got := At(secret, unix/30); got != want {
			t.Errorf("t=%d: got %s, want %s", unix, got, want)
		}
	}
}

func TestMatchWindowAndFormat(t *testing.T) {
	now := time.Unix(1234567890, 0)
	cur := now.Unix() / 30
	if step, ok := Match(secret, At(secret, cur), now); !ok || step != cur {
		t.Errorf("langkah sekarang harus cocok: %d %v", step, ok)
	}
	for _, d := range []int64{-1, 1} {
		if _, ok := Match(secret, At(secret, cur+d), now); !ok {
			t.Errorf("toleransi %+d langkah harus diterima", d)
		}
	}
	for _, d := range []int64{-2, 2} {
		if _, ok := Match(secret, At(secret, cur+d), now); ok {
			t.Errorf("selisih %+d langkah harus ditolak", d)
		}
	}
	for _, bad := range []string{"", "12345", "1234567", "abcdef", "00000a"} {
		if _, ok := Match(secret, bad, now); ok {
			t.Errorf("%q harus ditolak", bad)
		}
	}
	if _, ok := Match(secret, " "+At(secret, cur)+" ", now); !ok {
		t.Error("spasi di tepi (salin-tempel) harus diabaikan")
	}
}

func TestDecodeSecret(t *testing.T) {
	// base32 dari "12345678901234567890"
	b, err := DecodeSecret("gezd gnbv-gy3t qojq gezd gnbv gy3t qojq====")
	if err != nil || string(b) != "12345678901234567890" {
		t.Fatalf("got %q err %v", b, err)
	}
	if _, err := DecodeSecret("ABC"); err == nil {
		t.Error("kunci pendek harus ditolak")
	}
	if _, err := DecodeSecret("bukan-base32-!!!!!!!!!!"); err == nil {
		t.Error("karakter non-base32 harus ditolak")
	}
}
