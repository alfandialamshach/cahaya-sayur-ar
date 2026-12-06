package service

import "fmt"

// ErrInvalid membungkus kesalahan input yang aman ditampilkan ke klien (HTTP 400).
// Error lain dari service dianggap internal: dicatat di log, klien hanya menerima pesan generik.
type ErrInvalid struct{ Msg string }

func (e *ErrInvalid) Error() string { return e.Msg }

func invalid(format string, a ...any) error { return &ErrInvalid{Msg: fmt.Sprintf(format, a...)} }
