package handler

import (
	"bytes"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"testing"

	"cahaya-sayur-backend/internal/config"
	"cahaya-sayur-backend/internal/database"
	"cahaya-sayur-backend/internal/middleware"
	"cahaya-sayur-backend/internal/model"
	"cahaya-sayur-backend/internal/repository"
	"cahaya-sayur-backend/internal/service"
	"cahaya-sayur-backend/internal/testdb"

	"github.com/gin-gonic/gin"
	"golang.org/x/crypto/bcrypt"
	"gorm.io/gorm"
)

// Tes integrasi: router + service + repository asli di atas Postgres terisolasi (butuh TEST_DATABASE_URL).
type stack struct {
	r       *gin.Engine
	db      *gorm.DB
	authSvc service.AuthService
}

func newStack(t *testing.T) *stack {
	t.Helper()
	db := testdb.Open(t)
	if err := database.Migrate(db); err != nil {
		t.Fatal(err)
	}
	gin.SetMode(gin.TestMode)

	productRepo := repository.NewProductRepository(db)
	promoRepo := repository.NewPromoRepository(db)
	promoSvc := service.NewPromoService(promoRepo)
	orderH := NewOrderHandler(service.NewOrderService(repository.NewOrderRepository(db), productRepo, promoSvc, nil, repository.NewSettingRepository(db)))
	productH := NewProductHandler(service.NewProductService(productRepo, repository.NewCategoryRepository(db), nil))
	partnerH := NewPartnerHandler(service.NewPartnerService(repository.NewPartnerRepository(db)))
	promoH := NewPromoHandler(promoSvc)
	cfg := &config.Config{JWTSecret: "0123456789abcdef0123456789abcdef", JWTExpirationHours: 1}
	authSvc := service.NewAuthService(repository.NewUserRepository(db), cfg, nil)

	r := gin.New() // tanpa middleware auth: ditangani tes terpisah
	r.POST("/orders", middleware.OptionalAuth(cfg, authSvc.SessionValid), orderH.CreateOrder)
	r.POST("/orders/hajatan", middleware.OptionalAuth(cfg, authSvc.SessionValid), orderH.CreateHajatanOrder)
	r.GET("/account/orders", middleware.AuthMiddleware(cfg, authSvc.SessionValid), orderH.GetMyOrders)
	r.PATCH("/admin/orders/:id/status", orderH.UpdateOrderStatus)
	r.DELETE("/admin/orders/:id", orderH.DeleteOrder)
	r.POST("/admin/products", productH.CreateProduct)
	r.PUT("/admin/products/:id", productH.UpdateProduct)
	r.PUT("/admin/partners/:id", partnerH.UpdatePartner)
	r.POST("/admin/promos", promoH.CreatePromo)

	db.Create(&model.Category{ID: "sayur", Name: "Sayur Segar", Slug: "sayur"})
	return &stack{r: r, db: db, authSvc: authSvc}
}

func (s *stack) do(method, path string, body any) (int, map[string]any) {
	return s.doAs(nil, method, path, body)
}

// doAs mengirim request dengan cookie sesi (nil = tamu).
func (s *stack) doAs(session *http.Cookie, method, path string, body any) (int, map[string]any) {
	var buf bytes.Buffer
	if body != nil {
		_ = json.NewEncoder(&buf).Encode(body)
	}
	req := httptest.NewRequest(method, path, &buf)
	req.Header.Set("Content-Type", "application/json")
	if session != nil {
		req.AddCookie(session)
		req.Header.Set(middleware.CSRFHeader, "XMLHttpRequest")
	}
	w := httptest.NewRecorder()
	s.r.ServeHTTP(w, req)
	var out map[string]any
	_ = json.Unmarshal(w.Body.Bytes(), &out)
	return w.Code, out
}

func (s *stack) product(t *testing.T, stock int) model.Product {
	t.Helper()
	p := model.Product{
		Name: "Bayam", Slug: fmt.Sprintf("bayam-%d", stock), Price: 5000, Category: "sayur", CategoryName: "Sayur Segar",
		Unit: "ikat", Stock: stock,
		Variants: []model.ProductVariant{{ID: fmt.Sprintf("v-%d", stock), Name: "Besar", Price: 8000, Unit: "ikat", Stock: 5}},
	}
	if err := s.db.Create(&p).Error; err != nil {
		t.Fatal(err)
	}
	return p
}

func (s *stack) stock(id uint) int {
	var p model.Product
	s.db.First(&p, id)
	return p.Stock
}

func orderBody(productID uint, variant *string, qty int) map[string]any {
	item := map[string]any{"productId": productID, "quantity": qty}
	if variant != nil {
		item["variantId"] = *variant
	}
	return map[string]any{
		"fullName": "Siti", "whatsapp": "081234567890", "address": "Jl. Mawar 1", "shippingZoneId": "wangon-kota",
		"items": []any{item},
	}
}

func (s *stack) placeOrder(t *testing.T, productID uint, variant *string, qty int) string {
	t.Helper()
	code, body := s.do("POST", "/orders", orderBody(productID, variant, qty))
	if code != http.StatusCreated {
		t.Fatalf("buat pesanan: %d %v", code, body)
	}
	return body["data"].(map[string]any)["id"].(string)
}

func (s *stack) setStatus(id, status string) int {
	code, _ := s.do("PATCH", "/admin/orders/"+id+"/status", map[string]string{"status": status})
	return code
}

func TestOrderStatusFlowAndStockRestoreOnCancel(t *testing.T) {
	s := newStack(t)
	p := s.product(t, 10)

	id := s.placeOrder(t, p.ID, nil, 3)
	if got := s.stock(p.ID); got != 7 {
		t.Fatalf("stok setelah pesan = %d, want 7", got)
	}

	if c := s.setStatus(id, "DIPROSES"); c != http.StatusOK {
		t.Fatalf("PENDING->DIPROSES = %d", c)
	}
	if c := s.setStatus(id, "PENDING"); c != http.StatusConflict {
		t.Errorf("DIPROSES->PENDING = %d, want 409", c)
	}
	if c := s.setStatus(id, "DIBATALKAN"); c != http.StatusOK {
		t.Fatalf("DIPROSES->DIBATALKAN = %d", c)
	}
	if got := s.stock(p.ID); got != 10 {
		t.Errorf("stok setelah batal = %d, want 10 (dikembalikan)", got)
	}
	for _, next := range []string{"DIBATALKAN", "DIPROSES", "SELESAI"} {
		if c := s.setStatus(id, next); c != http.StatusConflict {
			t.Errorf("status akhir DIBATALKAN -> %s = %d, want 409", next, c)
		}
	}
	if got := s.stock(p.ID); got != 10 {
		t.Errorf("stok tidak boleh bertambah lagi, got %d", got)
	}
	if c := s.setStatus("CS-AR-TIDAKADA", "DIPROSES"); c != http.StatusNotFound {
		t.Errorf("ID tidak ada = %d, want 404", c)
	}
}

func TestCancelRestoresVariantStock(t *testing.T) {
	s := newStack(t)
	p := s.product(t, 10)
	variant := p.Variants[0].ID

	id := s.placeOrder(t, p.ID, &variant, 2)
	var v model.ProductVariant
	s.db.First(&v, "id = ?", variant)
	if v.Stock != 3 || s.stock(p.ID) != 10 {
		t.Fatalf("stok varian=%d produk=%d, want 3 dan 10", v.Stock, s.stock(p.ID))
	}
	s.setStatus(id, "DIBATALKAN")
	s.db.First(&v, "id = ?", variant)
	if v.Stock != 5 {
		t.Errorf("stok varian setelah batal = %d, want 5", v.Stock)
	}
}

func TestDeleteActiveOrderRestocksAndMissingIs404(t *testing.T) {
	s := newStack(t)
	p := s.product(t, 10)
	id := s.placeOrder(t, p.ID, nil, 2)

	if code, _ := s.do("DELETE", "/admin/orders/"+id, nil); code != http.StatusOK {
		t.Fatalf("hapus = %d", code)
	}
	if got := s.stock(p.ID); got != 10 {
		t.Errorf("stok setelah hapus pesanan aktif = %d, want 10", got)
	}
	if code, _ := s.do("DELETE", "/admin/orders/"+id, nil); code != http.StatusNotFound {
		t.Errorf("hapus ulang = %d, want 404", code)
	}

	// Pesanan SELESAI adalah arsip keuangan: tidak boleh dihapus, stok tidak berubah, pesanan tetap ada.
	id2 := s.placeOrder(t, p.ID, nil, 4)
	s.setStatus(id2, "SELESAI")
	if code, body := s.do("DELETE", "/admin/orders/"+id2, nil); code != http.StatusConflict {
		t.Errorf("hapus pesanan SELESAI = %d (%v), want 409", code, body)
	}
	if got := s.stock(p.ID); got != 6 {
		t.Errorf("stok setelah percobaan hapus pesanan SELESAI = %d, want 6", got)
	}
	var left int64
	s.db.Model(&model.Order{}).Where("id = ?", id2).Count(&left)
	if left != 1 {
		t.Error("pesanan SELESAI harus tetap ada setelah percobaan hapus")
	}
}

func TestProductValidationAndNotFound(t *testing.T) {
	s := newStack(t)
	base := func() map[string]any {
		return map[string]any{"name": "Kangkung", "price": 3000, "category": "sayur", "unit": "ikat", "stock": 5, "categoryName": "PALSU"}
	}

	bad := base()
	bad["image"] = "javascript:alert(1)"
	if code, _ := s.do("POST", "/admin/products", bad); code != http.StatusBadRequest {
		t.Errorf("image javascript: = %d, want 400", code)
	}
	bad = base()
	bad["category"] = "tidak-ada"
	if code, _ := s.do("POST", "/admin/products", bad); code != http.StatusBadRequest {
		t.Errorf("kategori tidak dikenal = %d, want 400", code)
	}

	ok := base()
	ok["image"] = "https://images.unsplash.com/x.jpg"
	code, body := s.do("POST", "/admin/products", ok)
	if code != http.StatusCreated {
		t.Fatalf("produk valid = %d %v", code, body)
	}
	if got := body["data"].(map[string]any)["categoryName"]; got != "Sayur Segar" {
		t.Errorf("categoryName harus dari DB, got %v", got)
	}
	if code, _ := s.do("PUT", "/admin/products/99999", base()); code != http.StatusNotFound {
		t.Errorf("update produk tidak ada = %d, want 404", code)
	}
}

func TestPartnerUpdateMissingAndInactivePromo(t *testing.T) {
	s := newStack(t)

	if code, _ := s.do("PUT", "/admin/partners/777", map[string]any{"name": "Fantasi", "category": "Warung & Resto"}); code != http.StatusNotFound {
		t.Errorf("update mitra tidak ada = %d, want 404", code)
	}
	var n int64
	s.db.Model(&model.Partner{}).Count(&n)
	if n != 0 {
		t.Errorf("update tidak boleh membuat mitra baru, jumlah = %d", n)
	}

	code, _ := s.do("POST", "/admin/promos", map[string]any{"code": "mati10", "discountType": "percentage", "discountValue": 10, "isActive": false})
	if code != http.StatusCreated {
		t.Fatalf("buat promo = %d", code)
	}
	var promo model.PromoCode
	s.db.First(&promo, "code = ?", "MATI10")
	if promo.IsActive {
		t.Error("promo dibuat dengan isActive=false harus tetap nonaktif")
	}
}

// login membuat akun pembeli dan mengembalikan cookie sesinya.
func (s *stack) login(t *testing.T, email string) *http.Cookie {
	t.Helper()
	hash, _ := bcrypt.GenerateFromPassword([]byte("rahasia-123"), bcrypt.MinCost)
	if err := s.db.Create(&model.User{Username: email, Email: email, Password: string(hash), Role: "customer"}).Error; err != nil {
		t.Fatal(err)
	}
	res, err := s.authSvc.Login(model.LoginRequest{Username: email, Password: "rahasia-123"})
	if err != nil {
		t.Fatal(err)
	}
	return &http.Cookie{Name: middleware.SessionCookie, Value: res.Token}
}

func TestMyOrdersAreLinkedToLoggedInAccountOnly(t *testing.T) {
	s := newStack(t)
	p := s.product(t, 50)
	siti := s.login(t, "siti@example.com")
	budi := s.login(t, "budi@example.com")

	order := func(c *http.Cookie, extra map[string]any) string {
		body := orderBody(p.ID, nil, 1)
		for k, v := range extra {
			body[k] = v
		}
		code, res := s.doAs(c, "POST", "/orders", body)
		if code != http.StatusCreated {
			t.Fatalf("pesan: %d %v", code, res)
		}
		return res["data"].(map[string]any)["id"].(string)
	}
	sitiOrder := order(siti, nil)
	order(budi, nil)
	guestOrder := order(nil, nil)
	spoof := order(nil, map[string]any{"userId": 1, "UserID": 1}) // klien tidak boleh menentukan pemilik
	code, _ := s.doAs(siti, "POST", "/orders/hajatan", map[string]any{"fullName": "Siti", "whatsapp": "081234567890", "eventType": "Hajatan", "eventDate": "2026-12-01", "address": "Wangon", "requestDetails": "10 kg bayam", "UserID": 2})
	if code != http.StatusCreated {
		t.Fatalf("hajatan: %d", code)
	}

	mine := func(c *http.Cookie) (ids []string, hajatan int, status int) {
		status, res := s.doAs(c, "GET", "/account/orders", nil)
		if status != http.StatusOK {
			return nil, 0, status
		}
		data := res["data"].(map[string]any)
		for _, o := range data["orders"].([]any) {
			ids = append(ids, o.(map[string]any)["id"].(string))
		}
		return ids, len(data["hajatan"].([]any)), status
	}

	ids, hajatan, _ := mine(siti)
	if len(ids) != 1 || ids[0] != sitiOrder || hajatan != 1 {
		t.Errorf("riwayat Siti = %v hajatan=%d, want hanya %s dan 1 hajatan", ids, hajatan, sitiOrder)
	}
	ids, hajatan, _ = mine(budi)
	if len(ids) != 1 || hajatan != 0 {
		t.Errorf("riwayat Budi = %v hajatan=%d, tidak boleh memuat pesanan orang lain", ids, hajatan)
	}
	for _, id := range ids {
		if id == guestOrder || id == spoof || id == sitiOrder {
			t.Errorf("riwayat Budi memuat pesanan yang bukan miliknya: %s", id)
		}
	}
	if _, _, status := mine(nil); status != http.StatusUnauthorized {
		t.Errorf("tanpa sesi = %d, want 401", status)
	}
}
