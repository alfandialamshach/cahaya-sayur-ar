package handler

import (
	"bytes"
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
func (r *memUserRepo) FindByID(id uint) (*model.User, error) {
	return r.find(func(u *model.User) bool { return u.ID == id })
}
func (r *memUserRepo) FindByPhone(v string) (*model.User, error) {
	return r.find(func(u *model.User) bool { return u.Phone != "" && u.Phone == v })
}
func (r *memUserRepo) FindByEmail(v string) (*model.User, error) {
	return r.find(func(u *model.User) bool { return u.Email == v })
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

// newAuthRouter merangkai rute seperti main.go: auth publik, /admin/* butuh JWT + role admin.
func newAuthRouter() (*gin.Engine, *memUserRepo) {
	gin.SetMode(gin.TestMode)
	cfg := &config.Config{JWTSecret: "0123456789abcdef0123456789abcdef", JWTExpirationHours: 1}
	repo := &memUserRepo{}
	svc := service.NewAuthService(repo, cfg, nil)
	h := NewAuthHandler(svc, cfg)

	r := gin.New()
	r.POST("/api/v1/auth/register", h.Register)
	r.POST("/api/v1/auth/login", h.Login)
	r.POST("/api/v1/auth/forgot-password", h.ForgotPassword)
	r.POST("/api/v1/auth/reset-password", h.ResetPassword)
	r.POST("/api/v1/auth/logout", h.Logout)
	r.GET("/api/v1/auth/session", h.Session)
	admin := r.Group("/api/v1/admin")
	admin.Use(middleware.AuthMiddleware(cfg, svc.SessionValid), middleware.RequireRole("admin"))
	admin.GET("/ping", func(c *gin.Context) { c.JSON(http.StatusOK, gin.H{"ok": true}) })
	return r, repo
}

func postJSON(r *gin.Engine, path, body string) *httptest.ResponseRecorder {
	req := httptest.NewRequest(http.MethodPost, path, bytes.NewBufferString(body))
	req.Header.Set("Content-Type", "application/json")
	w := httptest.NewRecorder()
	r.ServeHTTP(w, req)
	return w
}

func sessionCookie(w *httptest.ResponseRecorder) *http.Cookie {
	for _, ck := range w.Result().Cookies() {
		if ck.Name == middleware.SessionCookie {
			return ck
		}
	}
	return nil
}

const registerBody = `{"fullName":"Siti","email":"Siti@Example.com","password":"rahasia-123"}`

func TestRegisterAndLoginIssueSessionCookie(t *testing.T) {
	r, repo := newAuthRouter()

	w := postJSON(r, "/api/v1/auth/register", registerBody)
	if w.Code != http.StatusCreated {
		t.Fatalf("register status = %d, body = %s", w.Code, w.Body)
	}
	var body struct {
		Data model.AuthResponse `json:"data"`
	}
	if err := json.Unmarshal(w.Body.Bytes(), &body); err != nil {
		t.Fatal(err)
	}
	if bytes.Contains(w.Body.Bytes(), []byte(`"token"`)) {
		t.Fatal("token tidak boleh ada di body respons")
	}
	session := sessionCookie(w)
	if session == nil || !session.HttpOnly || session.Value == "" || session.SameSite != http.SameSiteLaxMode {
		t.Fatalf("cookie sesi HttpOnly harus diset: %+v", session)
	}
	if body.Data.User.Email != "siti@example.com" || body.Data.User.Role != "customer" {
		t.Fatalf("respons tidak sesuai: %+v", body.Data)
	}
	if len(repo.users) != 1 {
		t.Fatalf("harus membuat 1 akun, ada %d", len(repo.users))
	}

	// Login ulang dengan akun yang sama.
	login := postJSON(r, "/api/v1/auth/login", `{"username":"siti@example.com","password":"rahasia-123"}`)
	if login.Code != http.StatusOK || sessionCookie(login) == nil || len(repo.users) != 1 {
		t.Fatalf("login: status %d, akun %d", login.Code, len(repo.users))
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

func TestLoginRejections(t *testing.T) {
	r, _ := newAuthRouter()
	postJSON(r, "/api/v1/auth/register", registerBody)

	cases := []struct {
		name, body string
		want       int
	}{
		{"body bukan JSON", `bukan-json`, http.StatusBadRequest},
		{"tanpa password", `{"username":"siti@example.com"}`, http.StatusBadRequest},
		{"akun tidak ada", `{"username":"tidak-ada@example.com","password":"apa-saja-123"}`, http.StatusUnauthorized},
		{"password salah", `{"username":"siti@example.com","password":"salah-salah"}`, http.StatusUnauthorized},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			w := postJSON(r, "/api/v1/auth/login", tc.body)
			if w.Code != tc.want {
				t.Errorf("status = %d, want %d (body: %s)", w.Code, tc.want, w.Body)
			}
			if sessionCookie(w) != nil {
				t.Error("tidak boleh ada cookie sesi")
			}
		})
	}
}

func TestLoginLocksAfterRepeatedFailuresEvenWithCorrectPassword(t *testing.T) {
	r, _ := newAuthRouter()
	postJSON(r, "/api/v1/auth/register", registerBody)
	for range 5 {
		postJSON(r, "/api/v1/auth/login", `{"username":"siti@example.com","password":"salah-salah"}`)
	}
	w := postJSON(r, "/api/v1/auth/login", `{"username":"siti@example.com","password":"rahasia-123"}`)
	if w.Code != http.StatusTooManyRequests {
		t.Errorf("status = %d, harus 429 saat terkunci", w.Code)
	}
}

func TestLogoutRevokesSessionCookie(t *testing.T) {
	r, _ := newAuthRouter()
	session := sessionCookie(postJSON(r, "/api/v1/auth/register", `{"fullName":"Ani","email":"ani@example.com","password":"rahasia-123"}`))
	if session == nil {
		t.Fatal("cookie sesi tidak ada")
	}

	// Sesi dianggap hidup bila /auth/session mengenali akunnya (tanpa sesi: 200 dengan data null).
	loggedIn := func() bool {
		req := httptest.NewRequest(http.MethodGet, "/api/v1/auth/session", nil)
		req.AddCookie(session)
		w := httptest.NewRecorder()
		r.ServeHTTP(w, req)
		return bytes.Contains(w.Body.Bytes(), []byte("ani@example.com"))
	}
	if !loggedIn() {
		t.Fatal("sesi harus hidup sebelum logout")
	}

	req := httptest.NewRequest(http.MethodPost, "/api/v1/auth/logout", nil)
	req.AddCookie(session)
	req.Header.Set(middleware.CSRFHeader, "XMLHttpRequest")
	w := httptest.NewRecorder()
	r.ServeHTTP(w, req)
	if w.Code != http.StatusOK {
		t.Fatalf("logout = %d", w.Code)
	}
	if loggedIn() {
		t.Error("cookie lama setelah logout harus tidak dikenali (token tercuri tidak boleh tetap berlaku)")
	}
}

func TestSessionEndpointGuestAndLoggedIn(t *testing.T) {
	r, _ := newAuthRouter()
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

	cookie := sessionCookie(postJSON(r, "/api/v1/auth/register", `{"fullName":"Eka","email":"eka@example.com","password":"rahasia-123"}`))
	code, body := session(cookie)
	if code != http.StatusOK || !bytes.Contains([]byte(body), []byte("eka@example.com")) {
		t.Errorf("login: %d %s", code, body)
	}
}

func TestForgotPasswordLooksTheSameForKnownAndUnknownEmails(t *testing.T) {
	r, _ := newAuthRouter()
	postJSON(r, "/api/v1/auth/register", registerBody)

	known := postJSON(r, "/api/v1/auth/forgot-password", `{"email":"siti@example.com"}`)
	unknown := postJSON(r, "/api/v1/auth/forgot-password", `{"email":"tidak-ada@example.com"}`)
	if known.Code != http.StatusOK || unknown.Code != http.StatusOK {
		t.Fatalf("status = %d / %d, harus 200 keduanya", known.Code, unknown.Code)
	}
	if known.Body.String() != unknown.Body.String() {
		t.Errorf("respons harus identik: %q vs %q", known.Body, unknown.Body)
	}
	if w := postJSON(r, "/api/v1/auth/forgot-password", `{}`); w.Code != http.StatusBadRequest {
		t.Errorf("tanpa email = %d, harus 400", w.Code)
	}
}

func TestResetPasswordRejectsInvalidToken(t *testing.T) {
	r, _ := newAuthRouter()
	cases := map[string]string{
		"token palsu":    `{"token":"1.9999999999.abc","password":"sandi-baru-456"}`,
		"tanpa token":    `{"password":"sandi-baru-456"}`,
		"tanpa password": `{"token":"1.2.3"}`,
		"bukan JSON":     `bukan-json`,
	}
	for name, body := range cases {
		if w := postJSON(r, "/api/v1/auth/reset-password", body); w.Code != http.StatusBadRequest {
			t.Errorf("%s: status = %d, harus 400 (%s)", name, w.Code, w.Body)
		}
	}
}
