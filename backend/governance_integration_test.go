package main

import (
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestAgreementGovernanceIntegration(t *testing.T) {
	a := fixtureAPI(t, &testAgent{})
	for _, query := range []string{
		`UPDATE projects SET owner_id=1 WHERE id=1`,
		`INSERT INTO project_milestones(id,project_id,title,status) VALUES(11,1,'Milestone A','Menunggu pendanaan')`,
		`INSERT INTO project_milestones(id,project_id,title,status) VALUES(12,1,'Milestone B','Menunggu pendanaan')`,
		`INSERT INTO users(id,name,email,password_hash,role) VALUES(4,'Freelancer Dua','second@example.test','disabled','Freelancer')`,
		`INSERT INTO freelancer_profiles(user_id,display_name,skills,rate,description,portfolio_url) VALUES(4,'Freelancer Dua','Go',500000,'Pengembangan aplikasi dan website','https://example.test/')`,
	} {
		if _, err := a.pool.Exec(query); err != nil {
			t.Fatal(err)
		}
	}
	if _, err := a.pool.Exec(`INSERT INTO sessions(digest,user_id,expires_at) VALUES(?,4,TIMESTAMPADD(HOUR,1,UTC_TIMESTAMP()))`, digest("4")); err != nil {
		t.Fatal(err)
	}
	server := httptest.NewServer(a.handler())
	defer server.Close()
	call := func(actor, method, path, body string, want int) string {
		req, err := http.NewRequest(method, server.URL+"/api/projects/1/"+path, strings.NewReader(body))
		if err != nil {
			t.Fatal(err)
		}
		req.AddCookie(&http.Cookie{Name: cookie, Value: actor})
		req.Header.Set("Content-Type", "application/json")
		res, err := server.Client().Do(req)
		if err != nil {
			t.Fatal(err)
		}
		defer res.Body.Close()
		data, _ := io.ReadAll(res.Body)
		if res.StatusCode != want {
			t.Fatalf("%s %s got %d: %s", method, path, res.StatusCode, data)
		}
		return string(data)
	}
	call("1", "POST", "agreement-versions", "{}", 409)
	call("1", "POST", "milestones/11/fund", "{}", 409)
	call("1", "POST", "members", `{"freelancer_id":4}`, 201)
	call("1", "POST", "applications/4/select", "{}", 409)
	invitationReq, _ := http.NewRequest("POST", server.URL+"/api/applications/1/accept", strings.NewReader("{}"))
	invitationReq.Header.Set("Content-Type", "application/json")
	invitationReq.AddCookie(&http.Cookie{Name: cookie, Value: "4"})
	invitationRes, err := server.Client().Do(invitationReq)
	if err != nil {
		t.Fatal(err)
	}
	invitationRes.Body.Close()
	if invitationRes.StatusCode != 204 {
		t.Fatal(invitationRes.Status)
	}
	call("1", "POST", "applications/4/select", "{}", 204)
	call("2", "PUT", "milestones/11/assignee", `{"freelancer_id":2}`, 403)
	call("1", "PUT", "milestones/11/assignee", `{"freelancer_id":2}`, 204)
	call("1", "PUT", "milestones/12/assignee", `{"freelancer_id":4}`, 204)
	var agreement struct {
		ID int64 `json:"id"`
	}
	data := call("1", "POST", "agreement-versions", "{}", 201)
	if err := json.Unmarshal([]byte(data), &agreement); err != nil || agreement.ID == 0 {
		t.Fatal(data, err)
	}
	path := fmt.Sprintf("agreement-versions/%d/accept", agreement.ID)
	call("3", "POST", path, "{}", 404)
	if data = call("1", "POST", path, "{}", 200); !strings.Contains(data, `"state":"pending"`) {
		t.Fatal(data)
	}
	call("1", "POST", "milestones/11/fund", "{}", 409)
	if data = call("2", "POST", path, "{}", 200); !strings.Contains(data, `"state":"pending"`) {
		t.Fatal(data)
	}
	if data = call("4", "POST", path, "{}", 200); !strings.Contains(data, `"state":"active"`) {
		t.Fatal(data)
	}
	call("2", "POST", path, "{}", 409)
	call("1", "POST", "milestones/11/fund", "{}", 200)
	call("4", "POST", "milestones/11/proof", `{"evidence_url":"https://example.test"}`, 403)
	call("2", "POST", "milestones/11/proof", `{"evidence_url":"https://example.test"}`, 200)
	call("1", "POST", "milestones/11/revision", `{"note":"Ubah warna"}`, 200)
	call("2", "POST", "milestones/11/proof", `{"evidence_url":"https://example.test"}`, 200)
	call("1", "POST", "milestones/11/revision", `{"note":"Ubah lagi"}`, 409)
	call("1", "PUT", "milestones/11/assignee", `{"freelancer_id":2}`, 409)
	if data = call("1", "GET", "agreement-versions", "", 200); !strings.Contains(data, `"state":"active"`) {
		t.Fatal(data)
	}
	call("2", "POST", "offers", `{"label":"Dashboard","price":500000}`, 201)
	data = call("1", "POST", "offers/approve", "{}", 200)
	if !strings.Contains(data, `"approved_addon_value":500000`) {
		t.Fatal(data)
	}
	call("1", "POST", "milestones/12/fund", "{}", 409)
	data = call("1", "POST", "agreement-versions", "{}", 201)
	if err := json.Unmarshal([]byte(data), &agreement); err != nil {
		t.Fatal(err)
	}
	path = fmt.Sprintf("agreement-versions/%d/accept", agreement.ID)
	call("1", "POST", path, "{}", 200)
	call("2", "POST", path, "{}", 200)
	call("4", "POST", path, "{}", 200)
	call("4", "POST", "offers", `{"label":"Integrasi","price":250000}`, 201)
	data = call("1", "POST", "offers/approve", "{}", 200)
	if !strings.Contains(data, `"approved_addon_value":750000`) {
		t.Fatal(data)
	}
	data = call("1", "GET", "offers/history", "", 200)
	if !strings.Contains(data, "Dashboard") || !strings.Contains(data, "Integrasi") {
		t.Fatal(data)
	}
}
