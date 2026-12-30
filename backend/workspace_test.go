package main

import (
	"encoding/json"
	"testing"
	"time"

	"github.com/DATA-DOG/go-sqlmock"
)

func TestListFreelancers(t *testing.T) {
	h, mock := testAPI(t)
	session := expectAccount(mock, customerRole)
	mock.ExpectQuery("SELECT project_id FROM members").WithArgs(int64(10), int64(7)).
		WillReturnRows(sqlmock.NewRows([]string{"project_id"}).AddRow(10))
	mock.ExpectQuery("SELECT m.user_id FROM members").WithArgs(int64(10), int64(10)).
		WillReturnRows(sqlmock.NewRows([]string{"user_id"}).AddRow(21))
	mock.ExpectQuery("FROM freelancer_profiles f").WillReturnRows(
		sqlmock.NewRows([]string{"user_id", "display_name", "skills", "rate", "description", "portfolio_url"}).
			AddRow(21, "Sinta Web", "React, Tailwind CSS", 600000, "Spesialis frontend React untuk UMKM.", "https://example.com/sinta").
			AddRow(22, "Budi Go", "Go, MySQL", 900000, "Backend API Go dan database MySQL.", "https://example.com/budi"),
	)

	w := request(t, h, "GET", "/api/freelancers?project_id=10&q=react&max_rate=700000", "", session, 200)
	var items []freelancerDirectoryItem
	if err := json.Unmarshal(w.Body.Bytes(), &items); err != nil {
		t.Fatal(err)
	}
	if len(items) != 1 || items[0].UserID != 21 || !items[0].Invited {
		t.Fatalf("unexpected freelancers: %+v", items)
	}
}

func TestOpenProjectsAndJoinPermissions(t *testing.T) {
	h, mock := testAPI(t)
	custSession := expectAccount(mock, customerRole)
	request(t, h, "GET", "/api/open-projects", "", custSession, 403)

	flSession := expectAccount(mock, "Freelancer")
	profileCols := []string{"user_id", "display_name", "skills", "rate", "description", "portfolio_url"}
	mock.ExpectQuery("name: FreelancerProfileFor").WithArgs(7).WillReturnRows(
		sqlmock.NewRows(profileCols).AddRow(7, "Raka", "React", 500000, "Pengembang web React.", "https://example.com/raka"),
	)
	now := time.Now().UTC()
	mock.ExpectQuery("FROM projects p").WillReturnRows(
		sqlmock.NewRows([]string{"id", "name", "category", "scope", "budget", "deadline", "revision_quota", "created_at", "client_name"}).
			AddRow(5, "Website Klinik", "Company Profile", "5 halaman", 2500000, "14 Hari", 2, now, "Klinik A"),
	)
	w := request(t, h, "GET", "/api/open-projects?category=Company%20Profile", "", flSession, 200)
	var items []openProjectItem
	if err := json.Unmarshal(w.Body.Bytes(), &items); err != nil {
		t.Fatal(err)
	}
	if len(items) != 1 || items[0].ID != 5 || items[0].ClientName != "Klinik A" {
		t.Fatalf("unexpected open projects: %+v", items)
	}
}

func TestMilestoneTransitions(t *testing.T) {
	h, mock := testAPI(t)

	// Customer funds milestone
	session := expectAccount(mock, customerRole)
	mock.ExpectQuery("name: ProjectFor").WithArgs(int64(3), int64(7)).
		WillReturnRows(sqlmock.NewRows([]string{"id", "name"}).AddRow(3, "Proyek Uji"))
	mock.ExpectBegin()
	mock.ExpectQuery("FROM project_milestones m").WithArgs(int64(9), int64(3)).
		WillReturnRows(sqlmock.NewRows([]string{"title", "status", "amount", "agreement_version", "owner_id", "assigned_freelancer_id","onchain"}).AddRow("Tahap 1", "Menunggu pendanaan", 1000000, "v1.0", 7, 8,false))
	mock.ExpectQuery("SELECT state FROM project_agreements").WithArgs(int64(3)).
		WillReturnRows(sqlmock.NewRows([]string{"state"}).AddRow("active"))
	mock.ExpectExec("UPDATE project_milestones SET status = 'Didanai").WithArgs(int64(9), int64(3)).
		WillReturnResult(sqlmock.NewResult(0, 1))
	mock.ExpectExec("INSERT INTO project_events").WithArgs(int64(3), "v1.0", "Pendanaan simulasi Rp1.000.000 dicatat untuk Tahap 1.").
		WillReturnResult(sqlmock.NewResult(1, 1))
	mock.ExpectCommit()
	request(t, h, "POST", "/api/projects/3/milestones/9/fund", `{}`, session, 200)

	// Customer cannot submit proof (freelancer only)
	session = expectAccount(mock, customerRole)
	mock.ExpectQuery("name: ProjectFor").WithArgs(int64(3), int64(7)).
		WillReturnRows(sqlmock.NewRows([]string{"id", "name"}).AddRow(3, "Proyek Uji"))
	request(t, h, "POST", "/api/projects/3/milestones/9/proof", `{"evidence_url":"https://example.com"}`, session, 403)
}

func TestFormatRupiahSimple(t *testing.T) {
	if got := formatRupiahSimple(0); got != "Rp0" {
		t.Fatalf("got %q", got)
	}
	if got := formatRupiahSimple(1250000); got != "Rp1.250.000" {
		t.Fatalf("got %q", got)
	}
	if got := formatRupiahSimple(500); got != "Rp500" {
		t.Fatalf("got %q", got)
	}
}
