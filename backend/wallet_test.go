package main

import (
	"encoding/hex"
	"encoding/json"
	"fmt"
	"github.com/decred/dcrd/dcrec/secp256k1/v4"
	"github.com/decred/dcrd/dcrec/secp256k1/v4/ecdsa"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestWalletIntegration(t *testing.T) {
	a := fixtureAPI(t, &testAgent{})
	h := a.handler()
	key, err := secp256k1.GeneratePrivateKey()
	if err != nil {
		t.Fatal(err)
	}
	addr := "0x" + keccak(key.PubKey().SerializeUncompressed()[1:])[26:]
	call := func(method, path, body string, status int) string {
		r := httptest.NewRequest(method, "/api/me/wallet"+path, strings.NewReader(body))
		r.Header.Set("Content-Type", "application/json")
		r.AddCookie(&http.Cookie{Name: cookie, Value: "2"})
		w := httptest.NewRecorder()
		h.ServeHTTP(w, r)
		if w.Code != status {
			t.Fatalf("%d %s", w.Code, w.Body.String())
		}
		return w.Body.String()
	}
	call("PUT", "", `{"wallet_address":"0x12"}`, 400)
	var out struct{ Message string }
	if err = json.Unmarshal([]byte(call("POST", "/challenge", fmt.Sprintf(`{"wallet_address":"%s","chain_id":84532}`, addr), 200)), &out); err != nil {
		t.Fatal(err)
	}
	hash, _ := hex.DecodeString(keccak([]byte(fmt.Sprintf("\x19Ethereum Signed Message:\n%d%s", len(out.Message), out.Message)))[2:])
	s := ecdsa.SignCompact(key, hash, false)
	body := fmt.Sprintf(`{"wallet_address":"%s","signature":"0x%x"}`, addr, append(s[1:], s[0]))
	call("PUT", "", body, 200)
	call("PUT", "", body, 403)
	if !strings.Contains(call("GET", "", "", 200), addr) {
		t.Fatal("wallet missing")
	}
	call("PUT", "", `{"wallet_address":""}`, 200)
}
