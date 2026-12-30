package main

import (
	"encoding/json"
	"strings"
	"testing"
	"time"

	"github.com/DATA-DOG/go-sqlmock"
)

func TestOfferPermissionsAndFlow(t *testing.T) {
	h, mock := testAPI(t)

	// Customer cannot propose freelancer offer items
	custSession := expectAccount(mock, customerRole)
	mock.ExpectQuery("name: ProjectFor").WithArgs(int64(3), int64(7)).
		WillReturnRows(sqlmock.NewRows([]string{"id", "name"}).AddRow(3, "Proyek Web"))
	request(t, h, "POST", "/api/projects/3/offers", `{"label":"Admin","price":500000}`, custSession, 403)

	// Freelancer creates offer item
	flSession := expectAccount(mock, "Freelancer")
	profileCols := []string{"user_id", "display_name", "skills", "rate", "description", "portfolio_url"}
	mock.ExpectQuery("name: FreelancerProfileFor").WithArgs(7).WillReturnRows(
		sqlmock.NewRows(profileCols).AddRow(7, "Raka", "React", 500000, "Pengembang web React.", "https://example.com/raka"),
	)
	mock.ExpectQuery("name: ProjectFor").WithArgs(int64(3), int64(7)).
		WillReturnRows(sqlmock.NewRows([]string{"id", "name"}).AddRow(3, "Proyek Web"))
	mock.ExpectBegin()
	mock.ExpectQuery("SELECT offer_version, offer_status, agreement_version FROM projects").WithArgs(int64(3)).
		WillReturnRows(sqlmock.NewRows([]string{"offer_version", "offer_status", "agreement_version"}).
			AddRow(1, "Belum ada penawaran", "v1.0"))
	mock.ExpectQuery("INSERT INTO project_offer_items").
		WithArgs(int64(3), "Dashboard Admin", "Klausul 2", "Diluar lingkup awal", uint32(500000), int64(7)).
		WillReturnRows(sqlmock.NewRows([]string{"id"}).AddRow(11))
	mock.ExpectExec("UPDATE projects SET offer_version").WithArgs(uint32(1), int64(3)).
		WillReturnResult(sqlmock.NewResult(0, 1))
	mock.ExpectExec("INSERT INTO project_events").
		WithArgs(int64(3), "v1.0", `Mengajukan fitur tambahan "Dashboard Admin" (Rp500.000).`).
		WillReturnResult(sqlmock.NewResult(1, 1))
	mock.ExpectCommit()

	w := request(
		t, h, "POST", "/api/projects/3/offers",
		`{"label":"Dashboard Admin","clause_ref":"Klausul 2","reason":"Diluar lingkup awal","price":500000}`,
		flSession, 201,
	)
	var created workspaceOfferItem
	if err := json.Unmarshal(w.Body.Bytes(), &created); err != nil {
		t.Fatal(err)
	}
	if created.ID != 11 || !created.Selected {
		t.Fatalf("unexpected offer item: %+v", created)
	}

	// Customer approves selected items (partial)
	custSession = expectAccount(mock, customerRole)
	mock.ExpectQuery("name: ProjectFor").WithArgs(int64(3), int64(7)).
		WillReturnRows(sqlmock.NewRows([]string{"id", "name"}).AddRow(3, "Proyek Web"))
	mock.ExpectBegin()
	mock.ExpectQuery("SELECT offer_version, offer_status, approved_addon_value, deadline FROM projects").WithArgs(int64(3)).
		WillReturnRows(sqlmock.NewRows([]string{"offer_version", "offer_status", "approved_addon_value", "deadline"}).
			AddRow(1, "Menunggu persetujuan Anda", 0, "20 Jan 2027"))
	mock.ExpectQuery("SELECT label, price, selected FROM project_offer_items").WithArgs(int64(3)).
		WillReturnRows(sqlmock.NewRows([]string{"label", "price", "selected"}).
			AddRow("Dashboard Admin", 500000, true).
			AddRow("Pembayaran Online", 750000, false))
	mock.ExpectExec("UPDATE projects").
		WithArgs(uint32(2), "Disetujui sebagian", uint32(500000), "v1.1", int64(3)).
		WillReturnResult(sqlmock.NewResult(0, 1))
	mock.ExpectExec("INSERT INTO project_milestones").
		WithArgs(int64(3), "Pekerjaan Tambahan (v1.1)", "Dashboard Admin", uint32(500000), "20 Jan 2027").
		WillReturnResult(sqlmock.NewResult(4, 1))
	mock.ExpectExec("INSERT INTO project_events").
		WithArgs(int64(3), "v1.1", "Menyetujui penawaran tambahan (Dashboard Admin) sebesar Rp500.000.").
		WillReturnResult(sqlmock.NewResult(2, 1))
	mock.ExpectCommit()

	request(t, h, "POST", "/api/projects/3/offers/approve", `{}`, custSession, 200)
}

func TestProjectPdfInline(t *testing.T) {
	h, mock := testAPI(t)
	session := expectAccount(mock, customerRole)
	mock.ExpectQuery("name: ProjectFor").WithArgs(int64(3), int64(7)).
		WillReturnRows(sqlmock.NewRows([]string{"id", "name"}).AddRow(3, "Proyek PDF"))
	now := time.Now().UTC()
	mock.ExpectQuery("SELECT category, scope, budget").WithArgs(int64(3)).
		WillReturnRows(sqlmock.NewRows([]string{
			"category", "scope", "budget", "deadline", "revision_quota", "revisions_used",
			"agreement_version", "approved_addon_value", "offer_version", "offer_status", "created_at",
		}).AddRow("Company Profile", "5 halaman", 2000000, "20 Jan 2027", 2, 0, "v1.1", 500000, 2, "Disetujui sebagian", now))
	mock.ExpectQuery("SELECT u.role, u.name").WithArgs(int64(3)).
		WillReturnRows(sqlmock.NewRows([]string{"role", "name", "display_name"}).AddRow(customerRole, "Rina", ""))
	mock.ExpectQuery("SELECT id, code, title, detail FROM project_clauses").WithArgs(int64(3)).
		WillReturnRows(sqlmock.NewRows([]string{"id", "code", "title", "detail"}))
	mock.ExpectQuery("SELECT id, title, deliverable").WithArgs(int64(3)).
		WillReturnRows(sqlmock.NewRows([]string{"id", "title", "deliverable", "criteria", "amount", "due_date", "status", "evidence_url", "evidence_note", "client_feedback"}))
	mock.ExpectQuery("SELECT id, version, actor, action, created_at").WithArgs(int64(3)).
		WillReturnRows(sqlmock.NewRows([]string{"id", "version", "actor", "action", "created_at"}))
	mock.ExpectQuery("SELECT id, label, clause_ref, reason, price, selected").WithArgs(int64(3)).
		WillReturnRows(sqlmock.NewRows([]string{"id", "label", "clause_ref", "reason", "price", "selected"}).
			AddRow(11, "Dashboard Admin", "Klausul 2", "Tambahan", 500000, true))

	w := request(t, h, "GET", "/api/projects/3/pdf?disposition=inline", "", session, 200)
	if !strings.HasPrefix(w.Header().Get("Content-Disposition"), "inline;") {
		t.Fatalf("expected inline disposition, got %q", w.Header().Get("Content-Disposition"))
	}
	if ct := w.Header().Get("Content-Type"); ct != "application/pdf" {
		t.Fatalf("expected application/pdf, got %q", ct)
	}
}
