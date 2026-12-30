package main

import (
	"bytes"
	"database/sql/driver"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/DATA-DOG/go-sqlmock"
	"github.com/gin-gonic/gin"
	"github.com/jackc/pgx/v5/pgconn"
	"golang.org/x/crypto/bcrypt"

	"trustbridge/db"
)

const loginBody = `{"email":"QA@example.com","password":"test-only"}`

func testAPI(t *testing.T) (http.Handler, sqlmock.Sqlmock) {
	t.Helper()
	return testAPIWithGoogle(t, nil)
}

func testAPIWithGoogle(t *testing.T, google *googleAuth) (http.Handler, sqlmock.Sqlmock) {
	t.Helper()
	t.Setenv("COOKIE_SECURE", "true")
	gin.SetMode(gin.TestMode)
	pool, mock, err := sqlmock.New()
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		defer pool.Close()
		if err := mock.ExpectationsWereMet(); err != nil {
			t.Error(err)
		}
	})
	return api{pool: pool, q: db.New(pool), google: google}.handler(), mock
}

func request(t *testing.T, h http.Handler, method, path, body string, session *http.Cookie, want int) *httptest.ResponseRecorder {
	t.Helper()
	req := httptest.NewRequest(method, path, strings.NewReader(body))
	req.Header.Set("Content-Type", "application/json")
	if session != nil {
		req.AddCookie(session)
	}
	w := httptest.NewRecorder()
	h.ServeHTTP(w, req)
	if w.Code != want {
		t.Fatalf("%s %s: got %d, want %d. %s", method, path, w.Code, want, w.Body)
	}
	if want >= 400 && w.Header().Get("Set-Cookie") != "" {
		t.Fatal("unexpected cookie on failure")
	}
	return w
}

// Capture the digest written by sqlc so it can be checked against the returned cookie.
type sessionDigest []byte

func (d *sessionDigest) Match(v driver.Value) bool {
	b, ok := v.([]byte)
	*d = bytes.Clone(b)
	return ok
}

func expectSession(mock sqlmock.Sqlmock, old string) *sessionDigest {
	var stored sessionDigest
	mock.ExpectExec("DELETE FROM sessions").WithArgs(digest(old)).WillReturnResult(sqlmock.NewResult(0, 1))
	mock.ExpectExec("INSERT INTO sessions").WithArgs(&stored, 7, 7).WillReturnResult(sqlmock.NewResult(0, 1))
	mock.ExpectCommit()
	return &stored
}

func checkSession(t *testing.T, w *httptest.ResponseRecorder, stored *sessionDigest) *http.Cookie {
	t.Helper()
	cookies := w.Result().Cookies()
	if len(cookies) != 1 {
		t.Fatalf("got %d cookies, want 1", len(cookies))
	}
	return checkSessionCookie(t, cookies[0], stored)
}

func checkSessionCookie(t *testing.T, c *http.Cookie, stored *sessionDigest) *http.Cookie {
	t.Helper()
	if c.Name != "tb_session" || !c.HttpOnly || !c.Secure || c.SameSite != http.SameSiteLaxMode || c.Path != "/" || c.MaxAge != 604800 {
		t.Fatal("invalid session cookie attributes")
	}
	if c.Value == "" || c.Value == "old" || !bytes.Equal(*stored, digest(c.Value)) {
		t.Fatal("cookie does not match the new session")
	}
	return c
}

func TestLoginAndLogout(t *testing.T) {
	hash, err := bcrypt.GenerateFromPassword([]byte("test-only"), bcrypt.MinCost)
	if err != nil {
		t.Fatal(err)
	}
	for _, tc := range []struct {
		role, path  string
		adminStatus int
	}{
		{"Pelanggan biasa", "/api/login", 403},
		{"Freelancer", "/api/login", 403},
		{"Admin", "/api/admin/login", 200},
	} {
		t.Run(tc.role, func(t *testing.T) {
			h, mock := testAPI(t)
			mock.ExpectQuery("name: Credentials").WithArgs("qa@example.com").
				WillReturnRows(sqlmock.NewRows([]string{"id", "password_hash", "role"}).AddRow(7, hash, tc.role))
			mock.ExpectBegin()
			stored := expectSession(mock, "old")
			old := &http.Cookie{Name: "tb_session", Value: "old"}
			session := checkSession(t, request(t, h, "POST", tc.path, loginBody, old, 204), stored)

			for _, path := range []string{"/api/me", "/api/admin/me"} {
				status := 200
				if path == "/api/admin/me" {
					status = tc.adminStatus
				}
				mock.ExpectQuery("name: Profile").WithArgs(digest(session.Value)).
					WillReturnRows(sqlmock.NewRows([]string{"id", "name", "email", "role"}).AddRow(7, "QA", "qa@example.com", tc.role))
				if tc.role == "Freelancer" && path == "/api/me" {
					mock.ExpectQuery("name: FreelancerProfileFor").WithArgs(7).WillReturnRows(sqlmock.NewRows([]string{"user_id"}))
				}
				w := request(t, h, "GET", path, "", session, status)
				if status == 200 {
					var profile db.ProfileRow
					if err := json.Unmarshal(w.Body.Bytes(), &profile); err != nil || profile.ID != 7 || profile.Role != tc.role {
						t.Fatalf("unexpected profile: %s", w.Body)
					}
				}
			}

			mock.ExpectExec("DELETE FROM sessions").WithArgs(digest(session.Value)).WillReturnResult(sqlmock.NewResult(0, 1))
			out := request(t, h, "POST", "/api/logout", "", session, 204).Result().Cookies()
			if len(out) != 1 || out[0].Name != session.Name || out[0].MaxAge >= 0 {
				t.Fatal("logout did not expire session cookie")
			}
			mock.ExpectQuery("name: Profile").WithArgs(digest(session.Value)).
				WillReturnRows(sqlmock.NewRows([]string{"id", "name", "email", "role"}))
			request(t, h, "GET", "/api/me", "", session, 401)
		})
	}
}

func TestLoginRejected(t *testing.T) {
	for _, tc := range []struct{ name, role, path, password string }{
		{"admin on public login", "Admin", "/api/login", "test-only"},
		{"customer on admin login", "Pelanggan biasa", "/api/admin/login", "test-only"},
		{"freelancer on admin login", "Freelancer", "/api/admin/login", "test-only"},
		{"wrong password", "Freelancer", "/api/login", "different"},
		{"wrong admin password", "Admin", "/api/admin/login", "different"},
		{"unknown email", "", "/api/login", ""},
	} {
		t.Run(tc.name, func(t *testing.T) {
			h, mock := testAPI(t)
			rows := sqlmock.NewRows([]string{"id", "password_hash", "role"})
			if tc.role != "" {
				hash, err := bcrypt.GenerateFromPassword([]byte(tc.password), bcrypt.MinCost)
				if err != nil {
					t.Fatal(err)
				}
				rows.AddRow(7, hash, tc.role)
			}
			mock.ExpectQuery("name: Credentials").WithArgs("qa@example.com").WillReturnRows(rows)
			request(t, h, "POST", tc.path, loginBody, nil, 401)
		})
	}
}

func TestRegister(t *testing.T) {
	for _, tc := range []struct {
		name, role string
		status     int
	}{
		{"customer", "Pelanggan biasa", 204},
		{"freelancer", "Freelancer", 204},
		{"admin forbidden", "Admin", 400},
		{"missing role", "", 400},
		{"duplicate email", "Freelancer", 409},
	} {
		t.Run(tc.name, func(t *testing.T) {
			h, mock := testAPI(t)
			body := `{"name":" QA ","email":"QA@example.com","password":"test-only","role":"` + tc.role + `"}`
			var stored *sessionDigest
			if tc.status != 400 {
				mock.ExpectBegin()
				insert := mock.ExpectQuery("INSERT INTO users").WithArgs("QA", "qa@example.com", sqlmock.AnyArg(), tc.role)
				if tc.status == 409 {
					insert.WillReturnError(&pgconn.PgError{Code: "23505"})
					mock.ExpectRollback()
				} else {
					insert.WillReturnRows(sqlmock.NewRows([]string{"id"}).AddRow(7))
					stored = expectSession(mock, "")
				}
			}
			w := request(t, h, "POST", "/api/register", body, nil, tc.status)
			if tc.status == 204 {
				checkSession(t, w, stored)
			}
		})
	}
}
