package main

import (
	"net/http"
	"net/http/httptest"
	"os"
	"os/exec"
	"strings"
	"testing"
)

func TestRepositoryBrowser(t *testing.T) {
	if os.Getenv("AI_BROWSER_TEST") != "1" {
		t.Skip("opt-in browser test")
	}
	a := fixtureAPI(t, &observerFake{})
	_, err := a.pool.Exec(`INSERT INTO project_repositories(project_id,host,path,branch_name) VALUES (1,'github.com','team/project','main')`)
	if err != nil {
		t.Fatal(err)
	}
	_, err = a.pool.Exec(`INSERT INTO repository_checkpoints(project_id,commit_hash,state) VALUES (1,?,'baseline')`, strings.Repeat("a", 40))
	if err != nil {
		t.Fatal(err)
	}
	_, err = a.pool.Exec(`INSERT INTO repository_checkpoints(project_id,commit_hash,previous_hash,state,changes_json) VALUES (1,?,?,'recorded',?)`, strings.Repeat("b", 40), strings.Repeat("a", 40), `{"files":[{"path":"app.go","status":"modified","patch":"+ login"}],"truncated":false}`)
	if err != nil {
		t.Fatal(err)
	}
	mux := http.NewServeMux()
	mux.Handle("/api/", a.handler())
	mux.Handle("/assets/", http.FileServer(http.Dir("../frontend/dist")))
	mux.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) { http.ServeFile(w, r, "../frontend/dist/index.html") })
	server := httptest.NewServer(mux)
	defer server.Close()
	cmd := exec.CommandContext(t.Context(), "node", "testdata/repository-smoke.cjs", server.URL)
	if out, err := cmd.CombinedOutput(); err != nil {
		t.Fatalf("%s: %v", out, err)
	}
}
