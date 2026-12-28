package main

import (
	"context"
	"net/http"
	"net/http/httptest"
	"os"
	"os/exec"
	"testing"
	"time"
)

// Exercise the built React app with two isolated browsers and the real Gin API.
func TestAIChatBrowser(t *testing.T) {
	if os.Getenv("AI_BROWSER_TEST") != "1" {
		t.Skip("opt-in browser test")
	}
	a := fixtureAPI(t, &testAgent{pause: 4 * time.Second})
	// Move the customer's request beyond the first 200-message page.
	if _, err := a.pool.Exec(`UPDATE messages SET id=301 WHERE id=1;
 INSERT INTO messages (id,project_id,sender_id,body)
 WITH RECURSIVE seq(n) AS (SELECT 4 UNION ALL SELECT n+1 FROM seq WHERE n<204)
 SELECT n,1,2,CONCAT('Catatan ',n) FROM seq`); err != nil {
		t.Fatal(err)
	}
	ctx, stop := context.WithCancel(t.Context())
	done := make(chan struct{})
	go func() { defer close(done); a.runWorker(ctx) }()
	defer func() { stop(); <-done }()
	mux := http.NewServeMux()
	mux.Handle("/api/", a.handler())
	mux.Handle("/assets/", http.FileServer(http.Dir("../frontend/dist")))
	mux.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) { http.ServeFile(w, r, "../frontend/dist/index.html") })
	server := httptest.NewServer(mux)
	defer server.Close()
	cmd := exec.CommandContext(ctx, "node", "testdata/chat-smoke.cjs", server.URL)
	if out, err := cmd.CombinedOutput(); err != nil {
		t.Fatalf("%s: %v", out, err)
	}
}
