package main

import (
	"net/http"
	"net/http/httptest"
	"os"
	"os/exec"
	"testing"
)

func TestGovernanceBrowser(t *testing.T) {
	if os.Getenv("AI_BROWSER_TEST") != "1" {
		t.Skip("opt-in browser test")
	}
	a := fixtureAPI(t, &testAgent{})
	for _, query := range []string{
		`UPDATE projects SET owner_id=1 WHERE id=1`,
		`INSERT INTO project_milestones(id,project_id,title,status) VALUES(11,1,'Milestone A','Menunggu pendanaan')`,
	} {
		if _, err := a.pool.Exec(query); err != nil {
			t.Fatal(err)
		}
	}
	mux := http.NewServeMux()
	mux.Handle("/api/", a.handler())
	mux.Handle("/assets/", http.FileServer(http.Dir("../frontend/dist")))
	mux.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) { http.ServeFile(w, r, "../frontend/dist/index.html") })
	server := httptest.NewServer(mux)
	defer server.Close()
	cmd := exec.CommandContext(t.Context(), "node", "testdata/governance-smoke.cjs", server.URL)
	if out, err := cmd.CombinedOutput(); err != nil {
		t.Fatalf("%s: %v", out, err)
	}
}
