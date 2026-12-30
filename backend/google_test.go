package main

import (
	"crypto"
	"crypto/rand"
	"crypto/rsa"
	"encoding/json"
	"testing"
	"time"

	"github.com/DATA-DOG/go-sqlmock"
	"github.com/coreos/go-oidc/v3/oidc"
	"github.com/go-jose/go-jose/v4"
	"golang.org/x/crypto/bcrypt"
)

func TestGoogleDisabled(t *testing.T) {
	h, _ := testAPI(t)
	w := request(t, h, "GET", "/api/login/google", "", nil, 200)
	if w.Body.String() != `{"enabled":false}` || len(w.Result().Cookies()) != 0 {
		t.Fatal("unexpected Google config")
	}
	request(t, h, "POST", "/api/login/google", "{}", nil, 503)
}

func TestGoogleLogin(t *testing.T) {
	key, err := rsa.GenerateKey(rand.Reader, 2048)
	if err != nil {
		t.Fatal(err)
	}
	signer, err := jose.NewSigner(jose.SigningKey{Algorithm: jose.RS256, Key: key}, nil)
	if err != nil {
		t.Fatal(err)
	}
	keys := &oidc.StaticKeySet{PublicKeys: []crypto.PublicKey{&key.PublicKey}}
	google := &googleAuth{"test-client", oidc.NewVerifier(googleIssuer, keys, &oidc.Config{ClientID: "test-client"})}
	hash, err := bcrypt.GenerateFromPassword([]byte("test-only"), bcrypt.MinCost)
	if err != nil {
		t.Fatal(err)
	}

	for _, tc := range []struct {
		name, role, password string
		status               int
	}{
		{"new customer", "", "", 204},
		{"returning customer", customerRole, "", 204},
		{"password required", customerRole, "", 409},
		{"wrong password", customerRole, "different", 401},
		{"link existing", customerRole, "test-only", 204},
		{"admin", "Admin", "", 403},
		{"freelancer", "Freelancer", "", 403},
		{"role changed", "Admin", "", 403},
		{"wrong audience", "", "", 401},
		{"wrong issuer", "", "", 401},
		{"expired", "", "", 401},
		{"unverified", "", "", 401},
		{"wrong nonce", "", "", 401},
		{"missing cookie", "", "", 401},
		{"invalid signature", "", "", 401},
	} {
		t.Run(tc.name, func(t *testing.T) {
			h, mock := testAPIWithGoogle(t, google)
			cfg := request(t, h, "GET", "/api/login/google", "", nil, 200)
			var config struct{ ClientID, Nonce string }
			if err := json.Unmarshal(cfg.Body.Bytes(), &config); err != nil || config.ClientID != "test-client" || config.Nonce == "" {
				t.Fatalf("invalid config %s", cfg.Body)
			}
			state := cfg.Result().Cookies()[0]
			if state.Name != googleCookie || !state.HttpOnly || !state.Secure || state.MaxAge != 600 {
				t.Fatal("invalid Google challenge cookie")
			}
			claims := map[string]any{
				"iss": googleIssuer, "aud": config.ClientID, "sub": "google-sub",
				"exp": time.Now().Add(time.Minute).Unix(), "nonce": config.Nonce,
				"email": "QA@example.com", "name": "QA", "email_verified": true,
			}
			switch tc.name {
			case "wrong audience":
				claims["aud"] = "another-client"
			case "wrong issuer":
				claims["iss"] = "https://example.com"
			case "expired":
				claims["exp"] = time.Now().Add(-time.Hour).Unix()
			case "unverified":
				claims["email_verified"] = false
			case "wrong nonce":
				claims["nonce"] = "different"
			case "missing cookie":
				state = nil
			}
			payload, err := json.Marshal(claims)
			if err != nil {
				t.Fatal(err)
			}
			signed, err := signer.Sign(payload)
			if err != nil {
				t.Fatal(err)
			}
			if tc.name == "invalid signature" {
				signed.Signatures[0].Signature[0] ^= 1
			}
			credential, err := signed.CompactSerialize()
			if err != nil {
				t.Fatal(err)
			}
			body, err := json.Marshal(map[string]string{
				"credential": credential, "password": tc.password, "role": "Admin", "email": "ignored@example.com",
			})
			if err != nil {
				t.Fatal(err)
			}

			var stored *sessionDigest
			if tc.role != "" || tc.name == "new customer" {
				mock.ExpectBegin()
				linked := tc.name == "returning customer" || tc.name == "role changed"
				accounts := sqlmock.NewRows([]string{"id", "role"})
				if linked {
					accounts.AddRow(7, tc.role)
				}
				mock.ExpectQuery("name: GoogleAccount").WithArgs("google-sub").WillReturnRows(accounts)
				if !linked {
					rows := sqlmock.NewRows([]string{"id", "password_hash", "role"})
					if tc.role != "" {
						rows.AddRow(7, hash, tc.role)
					}
					mock.ExpectQuery("name: Credentials").WithArgs("qa@example.com").WillReturnRows(rows)
					if tc.name == "new customer" {
						mock.ExpectQuery("INSERT INTO users").WithArgs("QA", "qa@example.com", "!", customerRole).WillReturnRows(sqlmock.NewRows([]string{"id"}).AddRow(7))
					}
					if tc.status == 204 {
						mock.ExpectExec("INSERT INTO google_accounts").WithArgs("google-sub", 7).WillReturnResult(sqlmock.NewResult(1, 1))
					}
				}
				if tc.status == 204 {
					stored = expectSession(mock, "")
				} else {
					mock.ExpectRollback()
				}
			}
			w := request(t, h, "POST", "/api/login/google", string(body), state, tc.status)
			if tc.status == 204 {
				cookies := w.Result().Cookies()
				if len(cookies) != 2 || cookies[1].Name != googleCookie || cookies[1].MaxAge >= 0 {
					t.Fatal("Google challenge was not cleared")
				}
				checkSessionCookie(t, cookies[0], stored)
			}
			if tc.status == 409 {
				var result struct{ Code string }
				if json.Unmarshal(w.Body.Bytes(), &result) != nil || result.Code != "password_required" {
					t.Fatal("missing account linking prompt")
				}
			}
		})
	}
}
