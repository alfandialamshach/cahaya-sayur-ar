// Package phone menormalkan nomor telepon Indonesia ke format 62xxxxxxxx.
package phone

import "strings"

// Normalize membuang karakter non-angka dan mengubah awalan 0 menjadi 62.
func Normalize(input string) string {
	var sb strings.Builder
	for _, ch := range input {
		if ch >= '0' && ch <= '9' {
			sb.WriteRune(ch)
		}
	}
	num := sb.String()
	if strings.HasPrefix(num, "0") {
		return "62" + num[1:]
	}
	if !strings.HasPrefix(num, "62") && len(num) > 8 {
		return "62" + num
	}
	return num
}
