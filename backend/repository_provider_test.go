package main

import (
	"context"
	"io"
	"net/http"
	"os"
	"strings"
	"testing"
)

type repositoryTransport func(*http.Request) (*http.Response, error)

func (f repositoryTransport) RoundTrip(r *http.Request) (*http.Response, error) { return f(r) }

func TestInspectPublicRepository(t *testing.T) {
	hash := strings.Repeat("a", 40)
	cases := []struct{ host, metadata, commit string }{
		{"github.com", `{"private":false,"default_branch":"main"}`, `{"sha":"` + hash + `"}`},
		{"gitlab.com", `{"visibility":"public","default_branch":"main"}`, `{"id":"` + hash + `"}`},
		{"bitbucket.org", `{"is_private":false,"mainbranch":{"name":"main"}}`, `{"hash":"` + hash + `"}`},
	}
	for _, tc := range cases {
		t.Run(tc.host, func(t *testing.T) {
			calls := 0
			c := repositoryClient{http: &http.Client{Transport: repositoryTransport(func(r *http.Request) (*http.Response, error) {
				calls++
				body := tc.metadata
				if calls == 2 {
					body = tc.commit
				}
				return &http.Response{StatusCode: 200, Body: io.NopCloser(strings.NewReader(body)), Header: make(http.Header)}, nil
			})}}
			r, err := c.inspect(context.Background(), repositoryAddress{tc.host, "team/project"})
			if err != nil || r.Commit != hash || calls != 2 {
				t.Fatalf("repository: %+v, calls=%d, err=%v", r, calls, err)
			}
		})
	}
}

func TestLivePublicRepositories(t *testing.T) {
	if os.Getenv("REPOSITORY_LIVE_TEST") != "1" {
		t.Skip("opt-in public repository smoke test")
	}
	cases := []repositoryAddress{
		{"github.com", "octocat/Hello-World"},
		{"gitlab.com", "gitlab-org/gitlab"},
		{"bitbucket.org", "atlassian_tutorial/helloworld"},
	}
	for _, address := range cases {
		t.Run(address.Host, func(t *testing.T) {
			repo, err := newRepositoryClient().inspect(t.Context(), address)
			if err != nil || !commitHash.MatchString(repo.Commit) {
				t.Fatalf("repository unavailable: %v", err)
			}
		})
	}
}

func TestInspectRejectsPrivateRepository(t *testing.T) {
	c := repositoryClient{http: &http.Client{Transport: repositoryTransport(func(r *http.Request) (*http.Response, error) {
		return &http.Response{StatusCode: 200, Body: io.NopCloser(strings.NewReader(`{"private":true,"default_branch":"main"}`)), Header: make(http.Header)}, nil
	})}}
	if _, err := c.inspect(context.Background(), repositoryAddress{"github.com", "team/project"}); err == nil {
		t.Fatal("private repository accepted")
	}
}

func TestCompareGithub(t *testing.T) {
	old := strings.Repeat("a", 40)
	latest := strings.Repeat("b", 40)
	c := repositoryClient{http: &http.Client{Transport: repositoryTransport(func(r *http.Request) (*http.Response, error) {
		if !strings.HasSuffix(r.URL.Path, old+"..."+latest) {
			t.Errorf("wrong comparison path: %s", r.URL.Path)
		}
		return &http.Response{StatusCode: 200, Body: io.NopCloser(strings.NewReader(`{"status":"ahead","files":[{"filename":"src/app.go","status":"modified","patch":"+ hello"}]}`)), Header: make(http.Header)}, nil
	})}}
	result, err := c.compare(context.Background(), repositoryAddress{"github.com", "team/project"}, old, latest)
	if err != nil || len(result.Files) != 1 || result.Files[0].Patch != "+ hello" {
		t.Fatalf("unexpected comparison: %+v %v", result, err)
	}
}

func TestPatchRedaction(t *testing.T) {
	result := redactPatch("+ API_KEY=abc\n+ hello Rina", []string{"Rina"})
	if strings.Contains(result, "abc") || strings.Contains(result, "Rina") {
		t.Fatal("sensitive text was not masked")
	}
}

func TestCompareGitlabAndBitbucket(t *testing.T) {
	old, latest := strings.Repeat("a", 40), strings.Repeat("b", 40)
	cases := []struct {
		host, body, path string
		truncated        bool
	}{
		{"gitlab.com", `{"diffs":[{"old_path":"main.go","new_path":"main.go","diff":"+ login"}]}`, "main.go", false},
		{"bitbucket.org", `{"values":[{"status":"modified","new":{"path":"main.go"}}]}`, "main.go", true},
	}
	for _, tc := range cases {
		t.Run(tc.host, func(t *testing.T) {
			c := repositoryClient{http: &http.Client{Transport: repositoryTransport(func(r *http.Request) (*http.Response, error) {
				return &http.Response{StatusCode: 200, Body: io.NopCloser(strings.NewReader(tc.body)), Header: make(http.Header)}, nil
			})}}
			result, err := c.compare(t.Context(), repositoryAddress{tc.host, "team/project"}, old, latest)
			if err != nil || len(result.Files) != 1 || result.Files[0].Path != tc.path || result.Truncated != tc.truncated {
				t.Fatalf("%+v %v", result, err)
			}
		})
	}
}
