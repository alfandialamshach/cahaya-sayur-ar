package handler

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"testing"

	"cahaya-sayur-backend/internal/config"
	"cahaya-sayur-backend/internal/middleware"
	"cahaya-sayur-backend/internal/model"
	"cahaya-sayur-backend/internal/service"

	"github.com/gin-gonic/gin"
)

type memUserRepo struct {
	users  []*model.User
	nextID uint
}

func (r *memUserRepo) find(pred func(*model.User) bool) (*model.User, error) {
	for _, u := range r.users {
		if pred(u) {
			return u, nil
		}
	}
	return nil, errors.New("not found")
}
func (r *memUserRepo) FindByUsername(v string) (*model.User, error) {
	return r.find(func(u *model.User) bool { return u.Username == v })
}
func (r *memUserRepo) FindByID(id uint) (*model.User, error) {
	return r.find(func(u *model.User) bool { return u.ID == id })
}
func (r *memUserRepo) FindByGoogleID(v string) (*model.User, error) {
	return r.find(func(u *model.User) bool { return u.GoogleID != "" && u.GoogleID == v })
}
func (r *memUserRepo) FindByEmail(v string) (*model.User, error) {
	return r.find(func(u *model.User) bool { return u.Email == v })
}
func (r *memUserRepo) FindByPhone(v string) (*model.User, error) {
	return r.find(func(u *model.User) bool { return u.Phone == v })
}
func (r *memUserRepo) FindByUsernameOrEmail(v string) (*model.User, error) {
	return r.find(func(u *model.User) bool { return u.Username == v || u.Email == v })
}
func (r *memUserRepo) Create(u *model.User) error {
	r.nextID++
	u.ID = r.nextID
	r.users = append(r.users, u)
	return nil
}
func (r *memUserRepo) Update(*model.User) error { return nil }
func (r *memUserRepo) BumpTokenVersion(id uint) error {
	u, err := r.FindByID(id)
	if err != nil {
		return err
	}
	u.TokenVersion++
	return nil
}

type stubWA struct{}

func (stubWA) SendMessage(string, string) (bool, string, error) { return true, "", nil }
func (stubWA) GetWhatsAppWebURL(string, string) string          { return "" }

type stubGoogle struct {
	id  *service.GoogleIdentity
	err error
}

func (g stubGoogle) Verify(context.Context, string) (*service.GoogleIdentity, error) {
	return g.id, g.err
}

// newGoogleRouter merangkai rute seperti main.go: /auth/google publik, /admin/* butuh JWT + role admin.
func newGoogleRouter(google service.GoogleVerifier) (*gin.Engine, *memUserRepo) {
	gin.SetMode(gin.TestMode)
	cfg := &config.Config{JWTSecret: "0123456789abcdef0123456789abcdef", JWTExpirationHours: 1}
	repo := &memUserRepo{}
	svc := service.NewAuthService(repo, cfg, stubWA{}, google)
	h := NewAuthHandler(svc, cfg)

	r := gin.New()
	r.POST("/api/v1/auth/google", h.GoogleLogin)
	r.POST("/api/v1/auth/logout", h.Logout)
	r.GET("/api/v1/auth/session", h.Session)
	r.GET("/api/v1/auth/me", middleware.AuthMiddleware(cfg, svc.SessionValid), h.Me)
	admin := r.Group("/api/v1/admin")
	admin.Use(middleware.AuthMiddleware(cfg, svc.SessionValid), middleware.RequireRole("admin"))
	admin.GET("/ping", func(c *gin.Context) { c.JSON(http.StatusOK, gin.H{"ok": true}) })
	return r, repo
}

func postGoogle(r *gin.Engine, body string) *httptest.ResponseRecorder {
	req := httptest.NewRequest(http.MethodPost, "/api/v1/auth/google", bytes.NewBufferString(body))
	req.Header.Set("Content-Type", "application/json")
	w := httptest.NewRecorder()
	r.ServeHTTP(w, req)
	return w
}

func TestGoogleLoginFlowCreatesCustomerAndIssuesSessionToken(t *testing.T) {
	r, repo := newGoogleRouter(stubGoogle{id: &service.GoogleIdentity{Sub: "g-1", Email: "Siti@Example.com", Name: "Siti", Picture: "http://x/p.png"}})

	w := postGoogle(r, `{"idToken":"token-dari-google"}`)
	if w.Code != http.StatusOK {
		t.Fatalf("status = %d, body = %s", w.Code, w.Body)
	}
	var body struct {
		Data model.AuthResponse `json:"data"`
	}
	if err := json.Unmarshal(w.Body.Bytes(), &body); err != nil {
		t.Fatal(err)
	}
	if body.Data.Token != "" || w.Body.String() != "" && bytes.Contains(w.Body.Bytes(), []byte(`"token"`)) {
		t.Fatal("token tidak boleh ada di body respons")
	}
	var session *http.Cookie
	for _, ck := range w.Result().Cookies() {
		if ck.Name == middleware.SessionCookie {
			session = ck
		}
	}
	if session == nil || !session.HttpOnly || session.Value == "" || session.SameSite != http.SameSiteLaxMode {
		t.Fatalf("cookie sesi HttpOnly harus diset: %+v", session)
	}
	if body.Data.User.Email != "siti@example.com" || body.Data.User.Role != "customer" || body.Data.User.GoogleID != "g-1" {
		t.Fatalf("respons tidak sesuai: %+v", body.Data)
	}
	if len(repo.users) != 1 {
		t.Fatalf("harus membuat 1 akun, ada %d", len(repo.users))
	}

	// Login ulang memakai akun yang sama.
	if w2 := postGoogle(r, `{"idToken":"lagi"}`); w2.Code != http.StatusOK || len(repo.users) != 1 {
		t.Fatalf("login kedua: status %d, akun %d", w2.Code, len(repo.users))
	}

	// Token pembeli sah, tetapi tidak boleh masuk rute admin.
	req := httptest.NewRequest(http.MethodGet, "/api/v1/admin/ping", nil)
	req.AddCookie(session)
	rec := httptest.NewRecorder()
	r.ServeHTTP(rec, req)
	if rec.Code != http.StatusForbidden {
		t.Errorf("token customer ke rute admin = %d, harus 403", rec.Code)
	}
}

func TestGoogleLoginFlowRejections(t *testing.T) {
	cases := []struct {
		name   string
		google service.GoogleVerifier
		body   string
	}{
		{"token Google palsu", stubGoogle{err: errors.New("token Google tidak valid")}, `{"idToken":"palsu"}`},
		{"body tanpa idToken", stubGoogle{id: &service.GoogleIdentity{Sub: "g", Email: "a@b.c"}}, `{}`},
		{"body bukan JSON", stubGoogle{id: &service.GoogleIdentity{Sub: "g", Email: "a@b.c"}}, `bukan-json`},
		{"Google belum dikonfigurasi", service.NewGoogleVerifier(""), `{"idToken":"x"}`},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			r, repo := newGoogleRouter(tc.google)
			w := postGoogle(r, tc.body)
			if w.Code != http.StatusBadRequest {
				t.Errorf("status = %d, harus 400 (body: %s)", w.Code, w.Body)
			}
			if len(repo.users) != 0 {
				t.Error("tidak boleh ada akun yang dibuat")
			}
		})
	}
}

func TestLogoutRevokesSessionCookie(t *testing.T) {
	r, _ := newGoogleRouter(stubGoogle{id: &service.GoogleIdentity{Sub: "g-3", Email: "ani@example.com", Name: "Ani"}})
	login := postGoogle(r, `{"idToken":"x"}`)
	var session *http.Cookie
	for _, ck := range login.Result().Cookies() {
		if ck.Name == middleware.SessionCookie {
			session = ck
		}
	}
	if session == nil {
		t.Fatal("cookie sesi tidak ada")
	}

	me := func() int {
		req := httptest.NewRequest(http.MethodGet, "/api/v1/auth/me", nil)
		req.AddCookie(session)
		w := httptest.NewRecorder()
		r.ServeHTTP(w, req)
		return w.Code
	}
	if got := me(); got != http.StatusOK {
		t.Fatalf("me sebelum logout = %d", got)
	}

	req := httptest.NewRequest(http.MethodPost, "/api/v1/auth/logout", nil)
	req.AddCookie(session)
	req.Header.Set(middleware.CSRFHeader, "XMLHttpRequest")
	w := httptest.NewRecorder()
	r.ServeHTTP(w, req)
	if w.Code != http.StatusOK {
		t.Fatalf("logout = %d", w.Code)
	}
	if got := me(); got != http.StatusUnauthorized {
		t.Errorf("cookie lama setelah logout = %d, harus 401 (token tercuri tidak boleh tetap berlaku)", got)
	}
}

func TestSessionEndpointGuestAndLoggedIn(t *testing.T) {
	r, _ := newGoogleRouter(stubGoogle{id: &service.GoogleIdentity{Sub: "g-4", Email: "eka@example.com", Name: "Eka"}})
	session := func(cookie *http.Cookie) (int, string) {
		req := httptest.NewRequest(http.MethodGet, "/api/v1/auth/session", nil)
		if cookie != nil {
			req.AddCookie(cookie)
		}
		w := httptest.NewRecorder()
		r.ServeHTTP(w, req)
		return w.Code, w.Body.String()
	}

	if code, body := session(nil); code != http.StatusOK || body != `{"data":null}` {
		t.Errorf("tamu: %d %s, harus 200 dengan data null (bukan 401)", code, body)
	}
	if code, body := session(&http.Cookie{Name: middleware.SessionCookie, Value: "token-palsu"}); code != http.StatusOK || body != `{"data":null}` {
		t.Errorf("token palsu: %d %s", code, body)
	}

	login := postGoogle(r, `{"idToken":"x"}`)
	var cookie *http.Cookie
	for _, ck := range login.Result().Cookies() {
		if ck.Name == middleware.SessionCookie {
			cookie = ck
		}
	}
	code, body := session(cookie)
	if code != http.StatusOK || !bytes.Contains([]byte(body), []byte("eka@example.com")) {
		t.Errorf("login: %d %s", code, body)
	}
}
