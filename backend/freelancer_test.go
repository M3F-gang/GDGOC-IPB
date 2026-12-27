package main

import (
	"encoding/json"
	"net/http"
	"testing"

	"github.com/DATA-DOG/go-sqlmock"
)

func expectAccount(mock sqlmock.Sqlmock, role string) *http.Cookie {
	mock.ExpectQuery("name: Profile").WithArgs(digest("test-session")).WillReturnRows(
		sqlmock.NewRows([]string{"id", "name", "email", "role"}).AddRow(7, "QA", "qa@example.com", role))
	return &http.Cookie{Name: cookie, Value: "test-session"}
}

func TestFreelancerRequirements(t *testing.T) {
	const description = "Pembuatan halaman website untuk pelanggan."
	const portfolio = "https://example.com/karya"
	for _, tc := range []struct {
		name, role, skills, description, url string
		rate, want                           int
	}{
		{"customer", customerRole, "UI", description, portfolio, 500000, 403},
		{"admin", "Admin", "UI", description, portfolio, 500000, 403},
		{"blank skills", "Freelancer", "   ", description, portfolio, 500000, 400},
		{"zero rate", "Freelancer", "UI", description, portfolio, 0, 400},
		{"short description", "Freelancer", "UI", "Desain", portfolio, 500000, 400},
		{"unsafe URL", "Freelancer", "UI", description, "javascript:alert(1)", 500000, 400},
		{"missing hostname", "Freelancer", "UI", description, "https://", 500000, 400},
		{"complete", "Freelancer", " UI ", description, portfolio, 500000, 204},
	} {
		t.Run(tc.name, func(t *testing.T) {
			h, mock := testAPI(t)
			session := expectAccount(mock, tc.role)
			data, err := json.Marshal(map[string]any{
				"user_id": 42, "skills": tc.skills, "rate": tc.rate, "description": tc.description, "portfolio_url": tc.url,
			})
			if err != nil {
				t.Fatal(err)
			}
			if tc.want == 204 {
				mock.ExpectExec("name: SaveFreelancerProfile").WithArgs(7, "QA", "UI", 500000, description, portfolio).
					WillReturnResult(sqlmock.NewResult(0, 1))
			}
			request(t, h, "PUT", "/api/freelancer/profile", string(data), session, tc.want)
		})
	}
}

func TestFreelancerProjectAccess(t *testing.T) {
	h, mock := testAPI(t)
	session := expectAccount(mock, "Freelancer")
	columns := []string{"user_id", "display_name", "skills", "rate", "description", "portfolio_url"}
	mock.ExpectQuery("name: FreelancerProfileFor").WithArgs(7).WillReturnRows(sqlmock.NewRows(columns))
	request(t, h, "GET", "/api/projects", "", session, 403)
	session = expectAccount(mock, "Freelancer")
	mock.ExpectQuery("name: FreelancerProfileFor").WithArgs(7).WillReturnRows(sqlmock.NewRows(columns).
		AddRow(7, "QA", "UI", 500000, "Pembuatan halaman website.", "https://example.com/karya"))
	mock.ExpectQuery("name: MyProjects").WithArgs(7).WillReturnRows(sqlmock.NewRows([]string{"id", "name"}))
	request(t, h, "GET", "/api/projects", "", session, 200)
}
