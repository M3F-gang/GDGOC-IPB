package main

import (
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

func TestDisputesIntegration(t *testing.T) {
	a := fixtureAPI(t, &testAgent{})
	for _, q := range []string{
		`INSERT INTO users(id,name,email,password_hash,role) VALUES(5,'Admin','admin@example.test','disabled','Admin')`,
		`INSERT INTO project_milestones(id,project_id,title,status) VALUES(11,1,'Uji sengketa','Sengketa terbuka')`,
		`INSERT INTO milestone_evidence(project_id,milestone_id,user_id,evidence_url,evidence_note) VALUES(1,11,2,'https://example.test/proof','Bukti pekerjaan')`,
		`INSERT INTO milestone_revision_requests(project_id,milestone_id,requested_by,note) VALUES(1,11,1,'Perbaiki halaman')`,
		`INSERT INTO project_disputes(id,project_id,milestone_id,opened_by,reason) VALUES(1,1,11,1,'Hasil tidak sesuai')`,
	} {
		if _, err := a.pool.Exec(q); err != nil {
			t.Fatal(err)
		}
	}
	if _, err := a.pool.Exec(`INSERT INTO sessions(digest,user_id,expires_at) VALUES($1,5,NOW()+interval '1 hour')`, digest("5")); err != nil {
		t.Fatal(err)
	}
	server := httptest.NewServer(a.handler())
	defer server.Close()
	call := func(actor, method, path, body string, want int) string {
		req, _ := http.NewRequest(method, server.URL+"/api/admin/disputes"+path, strings.NewReader(body))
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
	call("1", "GET", "", "", 403)
	if data := call("5", "GET", "", "", 200); !strings.Contains(data, "Hasil tidak sesuai") {
		t.Fatal(data)
	}
	if data := call("5", "GET", "/1", "", 200); !strings.Contains(data, "Bukti pekerjaan") || !strings.Contains(data, "Perbaiki halaman") {
		t.Fatal(data)
	}
	call("5", "POST", "/1/resolve", `{"decision":"Perbaiki","outcome":"revision"}`, 403)
	call("5", "POST", "/1/claim", "{}", 204)
	call("5", "POST", "/1/claim", "{}", 409)
	call("5", "POST", "/1/resolve", `{"decision":"Perbaiki","outcome":"revision"}`, 204)
	var status, state string
	var events int
	if err := a.pool.QueryRow(`SELECT m.status,d.state,(SELECT COUNT(*) FROM dispute_events WHERE dispute_id=d.id) FROM project_milestones m JOIN project_disputes d ON d.milestone_id=m.id WHERE d.id=1`).Scan(&status, &state, &events); err != nil {
		t.Fatal(err)
	}
	if status != "Perlu revisi" || state != "resolved" || events != 2 {
		t.Fatal(fmt.Sprint(status, state, events))
	}
}
