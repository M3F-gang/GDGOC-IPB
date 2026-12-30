package main

import (
	"crypto/rand"
	"crypto/sha256"
	"database/sql"
	"encoding/hex"
	"errors"
	"github.com/gin-gonic/gin"
	"github.com/jackc/pgx/v5/pgconn"
	"golang.org/x/crypto/bcrypt"
	"log/slog"
	"net/http"
	"os"
	"strings"
	"trustbridge/db"
)

func fail(c *gin.Context, status int, msg string) { c.AbortWithStatusJSON(status, gin.H{"error": msg}) }
func failed(c *gin.Context, err error) bool {
	if err == nil {
		return false
	}
	if errors.Is(err, sql.ErrNoRows) {
		fail(c, 404, "Data tidak ditemukan.")
		return true
	}
	slog.Error("request failed", "route", c.FullPath(), "error", err)
	fail(c, 500, "Permintaan gagal.")
	return true
}
func bind(c *gin.Context, v any) bool {
	c.Request.Body = http.MaxBytesReader(c.Writer, c.Request.Body, 65536)
	if c.ContentType() != "application/json" || c.ShouldBindJSON(v) != nil {
		fail(c, 400, "Periksa kembali data Anda.")
		return false
	}
	return true
}

const cookie = "tb_session"

func digest(token string) []byte { h := sha256.Sum256([]byte(token)); return h[:] }
func setCookie(c *gin.Context, token string, age int) {
	c.SetSameSite(http.SameSiteLaxMode)
	c.SetCookie(cookie, token, age, "/", "", os.Getenv("COOKIE_SECURE") != "false", true)
}
func (a api) auth(c *gin.Context) {
	var in struct {
		Name     string
		Email    string `binding:"required,email,max=254"`
		Password string `binding:"required,min=8"`
		Role     string
		Remember bool
	}
	if !bind(c, &in) {
		return
	}
	if len(in.Password) > 72 {
		fail(c, 400, "Kata sandi maksimal 72 byte.")
		return
	}
	ctx := c.Request.Context()
	email := strings.ToLower(in.Email)
	var id int64
	var hash []byte
	register := c.FullPath() == "/api/register"
	if register {
		in.Name = strings.TrimSpace(in.Name)
		if in.Name == "" || len([]rune(in.Name)) > 32 || (in.Role != "Freelancer" && in.Role != "Pelanggan biasa") {
			fail(c, 400, "Nama atau peran tidak valid.")
			return
		}
		var err error
		hash, err = bcrypt.GenerateFromPassword([]byte(in.Password), 12)
		if failed(c, err) {
			return
		}
	} else {
		u, err := a.q.Credentials(ctx, email)
		if err != nil && !errors.Is(err, sql.ErrNoRows) {
			failed(c, err)
			return
		}
		adminLogin := c.FullPath() == "/api/admin/login"
		if err != nil || (u.Role == "Admin") != adminLogin || bcrypt.CompareHashAndPassword([]byte(u.PasswordHash), []byte(in.Password)) != nil {
			fail(c, 401, "Email atau kata sandi salah.")
			return
		}
		id = u.ID
	}
	tx, err := a.pool.BeginTx(ctx, nil)
	if failed(c, err) {
		return
	}
	defer tx.Rollback()
	q := a.q.WithTx(tx)
	if register {
		id, err = q.Register(ctx, db.RegisterParams{Name: in.Name, Email: email, Role: in.Role, PasswordHash: string(hash)})
		if duplicate(err) {
			fail(c, 409, "Email sudah terdaftar.")
			return
		}
		if failed(c, err) {
			return
		}
	}
	startSession(c, tx, id, in.Remember && c.FullPath() == "/api/login")
}

func startSession(c *gin.Context, tx *sql.Tx, id int64, remember bool) {
	days := int32(7)
	if remember {
		days = 30
	}
	ctx := c.Request.Context()
	q := db.New(tx)
	raw := make([]byte, 32)
	rand.Read(raw)
	token := hex.EncodeToString(raw)
	old, _ := c.Cookie(cookie)
	if failed(c, q.EndSession(ctx, digest(old))) || failed(c, q.NewSession(ctx, db.NewSessionParams{UserID: id, Digest: digest(token), Days: days})) || failed(c, tx.Commit()) {
		return
	}
	setCookie(c, token, int(days)*86400)
	if _, err := c.Cookie(googleCookie); err == nil {
		setGoogleCookie(c, "", -1)
	}
	c.Status(204)
}
func (a api) logout(c *gin.Context) {
	t, _ := c.Cookie(cookie)
	if failed(c, a.q.EndSession(c.Request.Context(), digest(t))) {
		return
	}
	setCookie(c, "", -1)
	c.Status(204)
}
func (a api) deleteAccount(c *gin.Context) {
	u := user(c)
	ctx := c.Request.Context()
	if _, err := a.pool.ExecContext(ctx, `DELETE FROM sessions WHERE user_id = $1`, u.ID); failed(c, err) {
		return
	}
	if _, err := a.pool.ExecContext(ctx, `DELETE FROM users WHERE id = $1`, u.ID); failed(c, err) {
		return
	}
	setCookie(c, "", -1)
	c.Status(204)
}
func (a api) session(c *gin.Context) {
	c.Header("Cache-Control", "no-store")
	t, _ := c.Cookie(cookie)
	u, err := a.q.Profile(c.Request.Context(), digest(t))
	if errors.Is(err, sql.ErrNoRows) {
		fail(c, 401, "Silakan masuk.")
		return
	}
	if failed(c, err) {
		return
	}
	c.Set("user", u)
}
func user(c *gin.Context) db.ProfileRow { return c.MustGet("user").(db.ProfileRow) }
func customer(c *gin.Context) {
	if user(c).Role != "Pelanggan biasa" {
		fail(c, 403, "Khusus pelanggan.")
	}
}

func admin(c *gin.Context) {
	if user(c).Role != "Admin" {
		fail(c, 403, "Khusus admin.")
	}
}

func duplicate(err error) bool {
	var e *pgconn.PgError
	return errors.As(err, &e) && e.Code == "23505"
}
