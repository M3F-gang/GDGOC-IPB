package main

import (
	"encoding/json"
	"testing"

	"github.com/DATA-DOG/go-sqlmock"
)

func TestBumpAgreementVersion(t *testing.T) {
	cases := map[string]string{
		"v1.0": "v1.1",
		"v1.9": "v1.10",
		"v2.3": "v2.4",
		"":     "v1.1",
		"bad":  "v1.1",
	}
	for in, want := range cases {
		if got := bumpAgreementVersion(in); got != want {
			t.Fatalf("bumpAgreementVersion(%q) = %q, want %q", in, got, want)
		}
	}
}

func TestUpdateAgreementAndPermissions(t *testing.T) {
	h, mock := testAPI(t)

	// Freelancer cannot update agreement
	flSession := expectAccount(mock, "Freelancer")
	mock.ExpectQuery("name: FreelancerProfileFor").WithArgs(7).WillReturnRows(
		sqlmock.NewRows([]string{"user_id", "display_name", "skills", "rate", "description", "portfolio_url"}).
			AddRow(7, "Raka", "React", 500000, "Pengembang web React.", "https://example.com/raka"),
	)
	mock.ExpectQuery("name: ProjectFor").WithArgs(int64(3), int64(7)).
		WillReturnRows(sqlmock.NewRows([]string{"id", "name"}).AddRow(3, "Proyek Uji"))
	request(t, h, "PATCH", "/api/projects/3/agreement", `{"budget":3000000}`, flSession, 403)

	// Customer updates scope, budget, revision_quota -> bumps v1.0 -> v1.1
	session := expectAccount(mock, customerRole)
	mock.ExpectQuery("name: ProjectFor").WithArgs(int64(3), int64(7)).
		WillReturnRows(sqlmock.NewRows([]string{"id", "name"}).AddRow(3, "Proyek Uji"))
	mock.ExpectQuery("SELECT owner_id FROM projects WHERE id=\\$1").WithArgs(int64(3)).
		WillReturnRows(sqlmock.NewRows([]string{"owner_id"}).AddRow(7))
	mock.ExpectBegin()
	mock.ExpectQuery("FROM projects WHERE id = \\$1 FOR UPDATE").WithArgs(int64(3)).
		WillReturnRows(sqlmock.NewRows([]string{
			"category", "scope", "budget", "deadline", "revision_quota", "revisions_used", "agreement_version",
		}).AddRow("Company Profile", "5 halaman", 2000000, "14 Hari", 2, 1, "v1.0"))
	mock.ExpectExec("UPDATE projects").
		WithArgs("Company Profile", "6 halaman + blog", uint32(3000000), "14 Hari", uint32(3), "v1.1", int64(3)).
		WillReturnResult(sqlmock.NewResult(0, 1))
	mock.ExpectExec("INSERT INTO project_events").
		WithArgs(int64(3), "v1.1", sqlmock.AnyArg()).
		WillReturnResult(sqlmock.NewResult(1, 1))
	mock.ExpectCommit()

	w := request(t, h, "PATCH", "/api/projects/3/agreement",
		`{"scope":"6 halaman + blog","budget":3000000,"revision_quota":3}`, session, 200)
	var out struct {
		AgreementVersion string `json:"agreement_version"`
		Budget           uint32 `json:"budget"`
		RevisionQuota    uint32 `json:"revision_quota"`
	}
	if err := json.Unmarshal(w.Body.Bytes(), &out); err != nil {
		t.Fatal(err)
	}
	if out.AgreementVersion != "v1.1" || out.Budget != 3000000 || out.RevisionQuota != 3 {
		t.Fatalf("unexpected agreement response: %+v", out)
	}

	// Empty body rejected with 400
	session = expectAccount(mock, customerRole)
	mock.ExpectQuery("name: ProjectFor").WithArgs(int64(3), int64(7)).
		WillReturnRows(sqlmock.NewRows([]string{"id", "name"}).AddRow(3, "Proyek Uji"))
	mock.ExpectQuery("SELECT owner_id FROM projects WHERE id=\\$1").WithArgs(int64(3)).
		WillReturnRows(sqlmock.NewRows([]string{"owner_id"}).AddRow(7))
	request(t, h, "PATCH", "/api/projects/3/agreement", `{}`, session, 400)
}

func TestMilestoneCRUD(t *testing.T) {
	h, mock := testAPI(t)

	// Create milestone
	session := expectAccount(mock, customerRole)
	mock.ExpectQuery("name: ProjectFor").WithArgs(int64(3), int64(7)).
		WillReturnRows(sqlmock.NewRows([]string{"id", "name"}).AddRow(3, "Proyek Uji"))
	mock.ExpectQuery("SELECT owner_id FROM projects WHERE id=\\$1").WithArgs(int64(3)).
		WillReturnRows(sqlmock.NewRows([]string{"owner_id"}).AddRow(7))
	mock.ExpectBegin()
	mock.ExpectQuery("SELECT agreement_version FROM projects").WithArgs(int64(3)).
		WillReturnRows(sqlmock.NewRows([]string{"agreement_version"}).AddRow("v1.0"))
	mock.ExpectQuery("INSERT INTO project_milestones").
		WithArgs(int64(3), "Desain UI", "Figma 5 halaman", "Responsif", uint32(1000000), "7 Hari").
		WillReturnRows(sqlmock.NewRows([]string{"id"}).AddRow(15))
	mock.ExpectExec("INSERT INTO project_events").
		WithArgs(int64(3), "v1.0", sqlmock.AnyArg()).
		WillReturnResult(sqlmock.NewResult(1, 1))
	mock.ExpectCommit()

	w := request(t, h, "POST", "/api/projects/3/milestones",
		`{"title":"Desain UI","deliverable":"Figma 5 halaman","criteria":"Responsif","amount":1000000,"due_date":"7 Hari"}`,
		session, 201)
	var created workspaceMilestone
	if err := json.Unmarshal(w.Body.Bytes(), &created); err != nil {
		t.Fatal(err)
	}
	if created.ID != 15 || created.Status != "Menunggu pendanaan" {
		t.Fatalf("unexpected created milestone: %+v", created)
	}

	// Cannot change amount after milestone is funded
	session = expectAccount(mock, customerRole)
	mock.ExpectQuery("name: ProjectFor").WithArgs(int64(3), int64(7)).
		WillReturnRows(sqlmock.NewRows([]string{"id", "name"}).AddRow(3, "Proyek Uji"))
	mock.ExpectQuery("SELECT owner_id FROM projects WHERE id=\\$1").WithArgs(int64(3)).
		WillReturnRows(sqlmock.NewRows([]string{"owner_id"}).AddRow(7))
	mock.ExpectBegin()
	mock.ExpectQuery("FROM project_milestones m").WithArgs(int64(15), int64(3)).
		WillReturnRows(sqlmock.NewRows([]string{
			"id", "title", "deliverable", "criteria", "amount", "due_date", "status", "agreement_version",
		}).AddRow(15, "Desain UI", "Figma", "Responsif", 1000000, "7 Hari", "Didanai (simulasi)", "v1.0"))
	mock.ExpectRollback()
	request(t, h, "PATCH", "/api/projects/3/milestones/15", `{"amount":1500000}`, session, 409)

	// Cannot delete funded milestone
	session = expectAccount(mock, customerRole)
	mock.ExpectQuery("name: ProjectFor").WithArgs(int64(3), int64(7)).
		WillReturnRows(sqlmock.NewRows([]string{"id", "name"}).AddRow(3, "Proyek Uji"))
	mock.ExpectQuery("SELECT owner_id FROM projects WHERE id=\\$1").WithArgs(int64(3)).
		WillReturnRows(sqlmock.NewRows([]string{"owner_id"}).AddRow(7))
	mock.ExpectBegin()
	mock.ExpectQuery("FROM project_milestones m").WithArgs(int64(15), int64(3)).
		WillReturnRows(sqlmock.NewRows([]string{"title", "status", "amount", "agreement_version", "owner_id", "assigned_freelancer_id","onchain"}).AddRow("Desain UI", "Didanai (simulasi)", 1000000, "v1.0", 7, nil,false))
	mock.ExpectQuery("SELECT state FROM project_agreements").WithArgs(int64(3)).
		WillReturnRows(sqlmock.NewRows([]string{"state"}).AddRow("active"))
	mock.ExpectRollback()
	request(t, h, "DELETE", "/api/projects/3/milestones/15", "", session, 409)

	// Delete unfunded milestone succeeds
	session = expectAccount(mock, customerRole)
	mock.ExpectQuery("name: ProjectFor").WithArgs(int64(3), int64(7)).
		WillReturnRows(sqlmock.NewRows([]string{"id", "name"}).AddRow(3, "Proyek Uji"))
	mock.ExpectQuery("SELECT owner_id FROM projects WHERE id=\\$1").WithArgs(int64(3)).
		WillReturnRows(sqlmock.NewRows([]string{"owner_id"}).AddRow(7))
	mock.ExpectBegin()
	mock.ExpectQuery("FROM project_milestones m").WithArgs(int64(16), int64(3)).
		WillReturnRows(sqlmock.NewRows([]string{"title", "status", "amount", "agreement_version", "owner_id", "assigned_freelancer_id","onchain"}).AddRow("Tahap Opsional", "Menunggu pendanaan", 500000, "v1.0", 7, nil,false))
	mock.ExpectQuery("SELECT state FROM project_agreements").WithArgs(int64(3)).
		WillReturnRows(sqlmock.NewRows([]string{"state"}).AddRow("active"))
	mock.ExpectExec("DELETE FROM project_milestones").WithArgs(int64(16), int64(3)).
		WillReturnResult(sqlmock.NewResult(0, 1))
	mock.ExpectExec("INSERT INTO project_events").
		WithArgs(int64(3), "v1.0", sqlmock.AnyArg()).
		WillReturnResult(sqlmock.NewResult(1, 1))
	mock.ExpectCommit()
	request(t, h, "DELETE", "/api/projects/3/milestones/16", "", session, 200)
}
