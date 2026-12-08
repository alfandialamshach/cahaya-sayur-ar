package handler

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"cahaya-sayur-backend/internal/model"
	"cahaya-sayur-backend/internal/service"

	"github.com/gin-gonic/gin"
)

type stubSettingRepo struct{}

func (stubSettingRepo) Get() (*model.StoreSettings, error) { return &model.StoreSettings{ID: 1}, nil }
func (stubSettingRepo) Update(*model.StoreSettings) error  { return nil }

// Batas jam yang salah adalah kesalahan input: admin harus menerima 400 beserta alasannya.
func TestUpdateStoreSettingsRejectsBadCutoffWithReason(t *testing.T) {
	gin.SetMode(gin.TestMode)
	r := gin.New()
	r.PUT("/settings", NewSettingHandler(service.NewSettingService(stubSettingRepo{})).UpdateStoreSettings)

	w := httptest.NewRecorder()
	body := `{"deliveryCutoffs":{"subuh":{"time":"21:00","daysBefore":0}}}`
	r.ServeHTTP(w, httptest.NewRequest(http.MethodPut, "/settings", strings.NewReader(body)))

	if w.Code != http.StatusBadRequest || !strings.Contains(w.Body.String(), "05:30") {
		t.Fatalf("got %d %s", w.Code, w.Body.String())
	}
}
