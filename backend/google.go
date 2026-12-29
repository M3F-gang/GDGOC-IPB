package main

import (
	"context"
	"crypto/rand"
	"database/sql"
	"encoding/hex"
	"errors"
	"net/http"
	"os"
	"strings"
	"time"

	"github.com/coreos/go-oidc/v3/oidc"
	"github.com/gin-gonic/gin"
	"golang.org/x/crypto/bcrypt"

	"trustbridge/db"
)

const (
	googleCookie = "tb_google"
	googleIssuer = "https://accounts.google.com"
	customerRole = "Pelanggan biasa"
)

type googleAuth struct {
	clientID string
	verifier *oidc.IDTokenVerifier
}

func newGoogleAuth(clientID string) *googleAuth {
	clientID = strings.TrimSpace(clientID)
	if clientID == "" {
		return nil
	}
	ctx := oidc.ClientContext(context.Background(), &http.Client{Timeout: 8 * time.Second})
	keys := oidc.NewRemoteKeySet(ctx, "https://www.googleapis.com/oauth2/v3/certs")
	return &googleAuth{clientID, oidc.NewVerifier(googleIssuer, keys, &oidc.Config{ClientID: clientID})}
}

func setGoogleCookie(c *gin.Context, value string, age int) {
	c.SetSameSite(http.SameSiteStrictMode)
	c.SetCookie(googleCookie, value, age, "/api/login/google", "", os.Getenv("COOKIE_SECURE") != "false", true)
}

func (a api) googleConfig(c *gin.Context) {
	c.Header("Cache-Control", "no-store")
	if a.google == nil {
		c.JSON(200, gin.H{"enabled": false})
		return
	}
	state, _ := c.Cookie(googleCookie)
	if state == "" {
		state = rand.Text()
	}
	setGoogleCookie(c, state, 600)
	c.JSON(200, gin.H{"enabled": true, "clientId": a.google.clientID, "nonce": hex.EncodeToString(digest(state))})
}

type googleIdentity struct {
	Email    string `json:"email"`
	Verified bool   `json:"email_verified"`
	Name     string `json:"name"`
}

func (a api) googleLogin(c *gin.Context) {
	c.Header("Cache-Control", "no-store")
	if a.google == nil {
		fail(c, 503, "Login Google belum tersedia.")
		return
	}
	var in struct {
		Credential string `binding:"required,max=16384"`
		Password   string
		Remember   bool
		Role       string
	}
	if !bind(c, &in) {
		return
	}
	state, err := c.Cookie(googleCookie)
	if err != nil || state == "" {
		fail(c, 401, "Muat ulang halaman untuk masuk dengan Google.")
		return
	}
	ctx := c.Request.Context()
	token, err := a.google.verifier.Verify(ctx, in.Credential)
	if err != nil || token.Nonce != hex.EncodeToString(digest(state)) || token.Subject == "" || len(token.Subject) > 255 {
		fail(c, 401, "Gagal memverifikasi akun Google. Silakan coba lagi.")
		return
	}
	var identity googleIdentity
	if token.Claims(&identity) != nil || !identity.Verified || identity.Email == "" || len(identity.Email) > 254 {
		fail(c, 401, "Gunakan akun Google dengan email terverifikasi.")
		return
	}
	tx, err := a.pool.BeginTx(ctx, nil)
	if failed(c, err) {
		return
	}
	defer tx.Rollback()
	q := a.q.WithTx(tx)
	targetRole := customerRole
	if in.Role == "Freelancer" {
		targetRole = "Freelancer"
	}
	u, err := q.GoogleAccount(ctx, token.Subject)
	if errors.Is(err, sql.ErrNoRows) {
		id, ok := linkCustomer(c, q, token.Subject, identity, in.Password, targetRole)
		if ok {
			startSession(c, tx, id, in.Remember)
		}
		return
	}
	if failed(c, err) {
		return
	}
	if u.Role != customerRole && u.Role != "Freelancer" {
		fail(c, 403, "Login Google hanya tersedia untuk pelanggan dan freelancer.")
		return
	}
	startSession(c, tx, u.ID, in.Remember)
}

func linkCustomer(c *gin.Context, q *db.Queries, subject string, identity googleIdentity, password string, targetRole string) (int64, bool) {
	ctx := c.Request.Context()
	email := strings.ToLower(strings.TrimSpace(identity.Email))
	u, err := q.Credentials(ctx, email)
	switch {
	case errors.Is(err, sql.ErrNoRows):
		name := strings.TrimSpace(identity.Name)
		if name == "" {
			name, _, _ = strings.Cut(email, "@")
		}
		runes := []rune(name)
		u.ID, err = q.Register(ctx, db.RegisterParams{
			Name: string(runes[:min(len(runes), 32)]), Email: email, Role: targetRole, PasswordHash: "!",
		})
	case failed(c, err):
		return 0, false
	case u.Role != customerRole && u.Role != "Freelancer":
		fail(c, 403, "Login Google hanya tersedia untuk pelanggan dan freelancer.")
		return 0, false
	case password == "":
		c.AbortWithStatusJSON(409, gin.H{"code": "password_required", "error": "Konfirmasi kata sandi TrustBridge untuk menghubungkan akun Google."})
		return 0, false
	case len(password) > 72 || bcrypt.CompareHashAndPassword([]byte(u.PasswordHash), []byte(password)) != nil:
		fail(c, 401, "Kata sandi TrustBridge salah.")
		return 0, false
	}
	if err == nil {
		err = q.LinkGoogle(ctx, db.LinkGoogleParams{Subject: subject, UserID: u.ID})
	}
	if duplicate(err) {
		fail(c, 409, "Akun sudah terhubung. Gunakan metode masuk sebelumnya.")
		return 0, false
	}
	return u.ID, !failed(c, err)
}
