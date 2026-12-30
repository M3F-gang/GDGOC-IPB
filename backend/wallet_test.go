package main

import (
	"encoding/json"
	"testing"

	"github.com/DATA-DOG/go-sqlmock"
)

func TestWalletEndpoints(t *testing.T) {
	h, mock := testAPI(t)

	// Reject malformed wallet address
	session := expectAccount(mock, "Freelancer")
	request(t, h, "PUT", "/api/me/wallet", `{"wallet_address":"0x1234"}`, session, 400)

	// Save valid lowercase wallet address
	valid := "0xAbCdEf0123456789aBcDeF0123456789AbCdEf01"
	normalized := "0xabcdef0123456789abcdef0123456789abcdef01"
	session = expectAccount(mock, "Freelancer")
	mock.ExpectExec("UPDATE users SET wallet_address").
		WithArgs(normalized, 7).
		WillReturnResult(sqlmock.NewResult(0, 1))
	w := request(t, h, "PUT", "/api/me/wallet", `{"wallet_address":"`+valid+`"}`, session, 200)
	var out map[string]string
	if err := json.Unmarshal(w.Body.Bytes(), &out); err != nil {
		t.Fatal(err)
	}
	if out["wallet_address"] != normalized {
		t.Fatalf("got %q, want %q", out["wallet_address"], normalized)
	}

	// Read saved wallet address
	session = expectAccount(mock, "Freelancer")
	mock.ExpectQuery("SELECT wallet_address FROM users").
		WithArgs(7).
		WillReturnRows(sqlmock.NewRows([]string{"wallet_address"}).AddRow(normalized))
	w = request(t, h, "GET", "/api/me/wallet", "", session, 200)
	if err := json.Unmarshal(w.Body.Bytes(), &out); err != nil {
		t.Fatal(err)
	}
	if out["wallet_address"] != normalized {
		t.Fatalf("GET got %q, want %q", out["wallet_address"], normalized)
	}

	// Allow unlinking with empty string
	session = expectAccount(mock, customerRole)
	mock.ExpectExec("UPDATE users SET wallet_address").
		WithArgs("", 7).
		WillReturnResult(sqlmock.NewResult(0, 1))
	w = request(t, h, "PUT", "/api/me/wallet", `{"wallet_address":""}`, session, 200)
	if err := json.Unmarshal(w.Body.Bytes(), &out); err != nil {
		t.Fatal(err)
	}
	if out["wallet_address"] != "" {
		t.Fatalf("expected empty wallet after unlink, got %q", out["wallet_address"])
	}
}
