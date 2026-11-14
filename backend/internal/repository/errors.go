package repository

import (
	"fmt"
	"strings"

	"cahaya-sayur-backend/internal/model"

	"gorm.io/gorm"
)

// ErrNotFound dikembalikan bila data yang dituju tidak ada (handler memetakannya ke 404).
var ErrNotFound = gorm.ErrRecordNotFound

// InvalidTransitionError: perpindahan status pesanan tidak diizinkan (handler memetakannya ke 409).
type InvalidTransitionError struct{ From, To model.OrderStatus }

func (e *InvalidTransitionError) Error() string {
	return fmt.Sprintf("status pesanan tidak bisa diubah dari %s ke %s", e.From, e.To)
}

// affected mengubah update/delete yang tidak menyentuh baris apa pun menjadi ErrNotFound.
func affected(res *gorm.DB) error {
	if res.Error != nil {
		return res.Error
	}
	if res.RowsAffected == 0 {
		return ErrNotFound
	}
	return nil
}

var likeEscaper = strings.NewReplacer(`\`, `\\`, `%`, `\%`, `_`, `\_`)

// likePattern membuat pola ILIKE "mengandung" dengan wildcard dari input pengguna di-escape.
func likePattern(s string) string { return "%" + likeEscaper.Replace(s) + "%" }
