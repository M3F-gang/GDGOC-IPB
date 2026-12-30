package main

import (
	"context"
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"trustbridge/internal/ai"
)

type observerFake struct{ testAgent }

func (*observerFake) Observe(ctx context.Context, question string, read ai.Read) (string, error) {
	for _, name := range []string{"ambil_checkpoint", "ambil_repository", "ambil_perubahan", "ambil_target_milestone", "ambil_catatan_progres"} {
		if _, err := read(name); err != nil {
			return "", err
		}
	}
	return "Satu file berubah.", nil
}

func TestRepositoryObserverIntegration(t *testing.T) {
	a := fixtureAPI(t, &observerFake{})
	_, err := a.pool.Exec(`INSERT INTO project_repositories(project_id,host,path,branch_name) VALUES (1,'github.com','team/project','main')`)
	if err != nil {
		t.Fatal(err)
	}
	_, err = a.pool.Exec(`INSERT INTO repository_checkpoints(project_id,commit_hash,state) VALUES (1,$1,'baseline')`, strings.Repeat("a", 40))
	if err != nil {
		t.Fatal(err)
	}
	filesJSON := `{"commit":"` + strings.Repeat("b", 40) + `","files":[{"path":"app.go","status":"present","content":"+ func login() {}"}],"truncated":false}`
	_, err = a.pool.Exec(`INSERT INTO repository_checkpoints(project_id,commit_hash,previous_hash,state,changes_json,files_json) VALUES (1,$1,$2,'recorded',$3,$4)`,
		strings.Repeat("b", 40), strings.Repeat("a", 40), `{"files":[{"path":"app.go","status":"modified","patch":"+ func login() {}"}],"truncated":false}`, filesJSON)
	if err != nil {
		t.Fatal(err)
	}
	server := httptest.NewServer(a.handler())
	defer server.Close()
	call := func(actor, method, path, body string, want int) string {
		req, _ := http.NewRequest(method, server.URL+"/api/projects/1/"+path, strings.NewReader(body))
		req.AddCookie(&http.Cookie{Name: cookie, Value: actor})
		req.Header.Set("Content-Type", "application/json")
		res, err := server.Client().Do(req)
		if err != nil {
			t.Fatal(err)
		}
		defer res.Body.Close()
		data, _ := io.ReadAll(res.Body)
		if res.StatusCode != want {
			t.Fatalf("%s got %d %s", path, res.StatusCode, data)
		}
		return string(data)
	}
	call("3", "GET", "repository", "", 404)
	call("1", "POST", "repository/observe", `{"question":"Apa perubahan?"}`, 403)
	call("1", "PUT", "repository/ai-consent", `{"accepted":true}`, 204)
	call("2", "PUT", "repository/ai-consent", `{"accepted":true}`, 204)
	status := call("1", "GET", "repository", "", 200)
	var repoStatus struct {
		Consent           bool `json:"consent"`
		CustomerConsent   bool `json:"customer_consent"`
		FreelancerConsent bool `json:"freelancer_consent"`
		Ready             bool `json:"ready"`
	}
	if err = json.Unmarshal([]byte(status), &repoStatus); err != nil || !repoStatus.Consent || !repoStatus.CustomerConsent || !repoStatus.FreelancerConsent || !repoStatus.Ready {
		t.Fatal(status, err)
	}
	output := call("1", "POST", "repository/observe", `{"question":"Apa perubahan?"}`, 200)
	var result struct {
		Answer string `json:"answer"`
		Files  []struct {
			Path string `json:"path"`
		} `json:"files"`
	}
	if err = json.Unmarshal([]byte(output), &result); err != nil || result.Answer == "" || len(result.Files) != 1 || result.Files[0].Path != "app.go" {
		t.Fatal(output, err)
	}
	if strings.Contains(output, "func login") {
		t.Fatal("raw patch exposed in answer")
	}
	saved := call("1", "GET", "repository/observations", "", 200)
	var observations struct {
		Answers []struct {
			ID        int64    `json:"id"`
			Question  string   `json:"question"`
			Answer    string   `json:"answer"`
			Citations []string `json:"citations"`
		} `json:"answers"`
	}
	if err = json.Unmarshal([]byte(saved), &observations); err != nil || len(observations.Answers) != 1 || observations.Answers[0].Answer != "Satu file berubah." || observations.Answers[0].Question != "Apa perubahan?" || len(observations.Answers[0].Citations) == 0 {
		t.Fatal(saved, err)
	}
	call("3", "GET", "repository/observations", "", 404)
	call("2", "POST", "repository/observe", `{"question":"Apa perubahan?"}`, 403)
	call("2", "PUT", "repository/ai-consent", `{"accepted":false}`, 204)
	call("1", "POST", "repository/observe", `{"question":"Apa perubahan?"}`, 403)
}
