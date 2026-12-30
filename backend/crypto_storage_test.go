package main

import (
	"bytes"
	"context"
	"encoding/json"
	"mime/multipart"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/DATA-DOG/go-sqlmock"
)

func TestVerifyMilestoneTx(t *testing.T) {
	orig := verifyTxReceipt
	t.Cleanup(func() { verifyTxReceipt = orig })

	h, mock := testAPI(t)

	// Invalid chain rejected with 400
	session := expectAccount(mock, customerRole)
	mock.ExpectQuery("name: ProjectFor").WithArgs(int64(3), int64(7)).
		WillReturnRows(sqlmock.NewRows([]string{"id", "name"}).AddRow(3, "Proyek Uji"))
	badHash := "0x" + "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"
	request(t, h, "POST", "/api/projects/3/milestones/9/crypto/verify",
		`{"tx_hash":"`+badHash+`","chain_id":1,"action":"fund"}`, session, 400)

	// Reverted transaction rejected with 409
	verifyTxReceipt = func(_ context.Context, _, _ string) (*rpcReceiptResult, error) {
		return &rpcReceiptResult{Status: "0x0", TransactionHash: badHash}, nil
	}
	session = expectAccount(mock, customerRole)
	mock.ExpectQuery("name: ProjectFor").WithArgs(int64(3), int64(7)).
		WillReturnRows(sqlmock.NewRows([]string{"id", "name"}).AddRow(3, "Proyek Uji"))
	request(t, h, "POST", "/api/projects/3/milestones/9/crypto/verify",
		`{"tx_hash":"`+badHash+`","chain_id":84532,"action":"fund"}`, session, 409)

	// Successful Base Sepolia funding verification
	wallet := "0x1111111111111111111111111111111111111111"
	verifyTxReceipt = func(_ context.Context, rpcURL, _ string) (*rpcReceiptResult, error) {
		if rpcURL == "" {
			t.Fatal("expected rpcURL for Base Sepolia")
		}
		return &rpcReceiptResult{
			Status:          "0x1",
			TransactionHash: badHash,
			From:            wallet,
			BlockNumber:     "0x1234",
		}, nil
	}
	session = expectAccount(mock, customerRole)
	mock.ExpectQuery("name: ProjectFor").WithArgs(int64(3), int64(7)).
		WillReturnRows(sqlmock.NewRows([]string{"id", "name"}).AddRow(3, "Proyek Uji"))
	mock.ExpectBegin()
	mock.ExpectQuery("FROM project_milestones m").WithArgs(int64(9), int64(3)).
		WillReturnRows(sqlmock.NewRows([]string{"title", "status", "amount", "agreement_version", "owner_id", "assigned_freelancer_id"}).
			AddRow("Tahap 1", "Menunggu pendanaan", 1000000, "v1.0", 7, nil))
	mock.ExpectQuery("SELECT state FROM project_agreements").WithArgs(int64(3)).
		WillReturnRows(sqlmock.NewRows([]string{"state"}).AddRow("active"))
	mock.ExpectExec("UPDATE project_milestones").
		WithArgs("Didanai (simulasi)", badHash, wallet, int64(84532), int64(9), int64(3)).
		WillReturnResult(sqlmock.NewResult(0, 1))
	mock.ExpectExec("INSERT INTO project_events").
		WithArgs(int64(3), "v1.0", sqlmock.AnyArg()).
		WillReturnResult(sqlmock.NewResult(1, 1))
	mock.ExpectCommit()

	w := request(t, h, "POST", "/api/projects/3/milestones/9/crypto/verify",
		`{"tx_hash":"`+badHash+`","wallet_address":"`+wallet+`","chain_id":84532,"action":"fund"}`,
		session, 200)
	var out map[string]any
	if err := json.Unmarshal(w.Body.Bytes(), &out); err != nil {
		t.Fatal(err)
	}
	if out["status"] != "Didanai (simulasi)" || out["tx_hash"] != badHash {
		t.Fatalf("unexpected verify response: %+v", out)
	}
}

func TestUploadMilestoneProofConfigAndFormat(t *testing.T) {
	t.Setenv("SUPABASE_URL", "")
	t.Setenv("SUPABASE_SERVICE_ROLE_KEY", "")

	h, mock := testAPI(t)
	session := expectAccount(mock, "Freelancer")
	mock.ExpectQuery("name: FreelancerProfileFor").WithArgs(7).WillReturnRows(
		sqlmock.NewRows([]string{"user_id", "display_name", "skills", "rate", "description", "portfolio_url"}).
			AddRow(7, "Raka", "React", 500000, "Pengembang web React.", "https://example.com/raka"),
	)
	mock.ExpectQuery("name: ProjectFor").WithArgs(int64(3), int64(7)).
		WillReturnRows(sqlmock.NewRows([]string{"id", "name"}).AddRow(3, "Proyek Uji"))

	var buf bytes.Buffer
	writer := multipart.NewWriter(&buf)
	part, err := writer.CreateFormFile("file", "proof.png")
	if err != nil {
		t.Fatal(err)
	}
	_, _ = part.Write([]byte{0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A})
	_ = writer.Close()

	req := httptest.NewRequest(http.MethodPost, "/api/projects/3/milestones/9/proof/upload", &buf)
	req.Header.Set("Content-Type", writer.FormDataContentType())
	req.AddCookie(session)
	w := httptest.NewRecorder()
	h.ServeHTTP(w, req)
	if w.Code != 503 {
		t.Fatalf("expected 503 when Supabase Storage is unconfigured, got %d: %s", w.Code, w.Body.String())
	}
}

func TestRpcURLForChain(t *testing.T) {
	if _, ok := rpcURLForChain(84532); !ok {
		t.Fatal("Base Sepolia should be supported")
	}
	if _, ok := rpcURLForChain(80002); !ok {
		t.Fatal("Polygon Amoy should be supported")
	}
	if _, ok := rpcURLForChain(1); ok {
		t.Fatal("Ethereum mainnet should not be enabled by default")
	}
}
