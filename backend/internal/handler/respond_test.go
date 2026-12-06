package handler

import (
	"errors"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"cahaya-sayur-backend/internal/model"
	"cahaya-sayur-backend/internal/service"

	"github.com/gin-gonic/gin"
)

type failingHajatanSvc struct {
	service.OrderService
	err error
}

func (s failingHajatanSvc) CreateHajatanOrder(*model.HajatanOrder) (*model.HajatanOrder, error) {
	return nil, s.err
}

// Error database tidak boleh bocor ke pembeli; error validasi tetap tampil apa adanya.
func TestCreateHajatanOrderHidesInternalErrors(t *testing.T) {
	gin.SetMode(gin.TestMode)
	body := `{"fullName":"A","whatsapp":"0812345678","eventType":"x","eventDate":"x","address":"x","requestDetails":"x"}`
	for _, tc := range []struct {
		err      error
		code     int
		contains string
		hidden   string
	}{
		{errors.New("pq: duplicate key value violates unique constraint"), http.StatusInternalServerError, "Gagal menyimpan", "pq:"},
		{&service.ErrInvalid{Msg: "alamat wajib diisi"}, http.StatusBadRequest, "alamat wajib diisi", ""},
	} {
		r := gin.New()
		r.POST("/h", NewOrderHandler(failingHajatanSvc{err: tc.err}).CreateHajatanOrder)
		w := httptest.NewRecorder()
		r.ServeHTTP(w, httptest.NewRequest(http.MethodPost, "/h", strings.NewReader(body)))
		if w.Code != tc.code || !strings.Contains(w.Body.String(), tc.contains) {
			t.Fatalf("err %v: got %d %s", tc.err, w.Code, w.Body.String())
		}
		if tc.hidden != "" && strings.Contains(w.Body.String(), tc.hidden) {
			t.Fatalf("detail internal bocor: %s", w.Body.String())
		}
	}
}
