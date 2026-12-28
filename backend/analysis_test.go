package main

import (
	"context"
	"database/sql"
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/go-sql-driver/mysql"
	"github.com/pressly/goose/v3"
	"trustbridge/db"
	"trustbridge/internal/ai"
)

type testAgent struct {
	transient bool
	bad       bool
	pause     time.Duration
}

func (f *testAgent) Analyze(ctx context.Context, text string, read ai.Read) (string, error) {
	for _, name := range []string{ai.Agreement, ai.Revisions, ai.Rate} {
		if _, err := read(name); err != nil {
			return "", err
		}
	}
	if f.transient {
		f.transient = false
		return "", ai.ErrTemporary
	}
	if f.bad {
		_, err := read(ai.Save)
		return "", err
	}
	if f.pause != 0 {
		select {
		case <-ctx.Done():
			return "", ctx.Err()
		case <-time.After(f.pause):
		}
	}
	return `{"items":[
 {"request":"Warna tombol","classification":"Revisi","reason":"Perubahan minor","clause_ref":"K2"},
 {"request":"Jenis huruf","classification":"Revisi","reason":"Perubahan minor","clause_ref":"K2"},
 {"request":"Dashboard admin","classification":"Pekerjaan Tambahan","reason":"Di luar lingkup","clause_ref":"K1"},
 {"request":"Pembayaran online","classification":"Pekerjaan Tambahan","reason":"Di luar lingkup","clause_ref":"K1"}]}`, nil
}

// Provision only a uniquely named database on an explicitly configured local test server.
func fixtureAPI(t *testing.T, provider ai.Provider) api {
	t.Helper()
	dsn := os.Getenv("AI_TEST_DSN")
	if dsn == "" {
		t.Skip("set AI_TEST_DSN for MySQL integration")
	}
	cfg, err := mysql.ParseDSN(dsn)
	if err != nil || cfg.DBName != "" || !strings.HasPrefix(cfg.Addr, "127.0.0.1:") {
		t.Fatal("expected localhost test DSN without database")
	}
	cfg.ParseTime = true
	admin, err := sql.Open("mysql", cfg.FormatDSN())
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { admin.Close() })
	name := fmt.Sprintf("tb_ai_test_%d", time.Now().UnixNano())
	if _, err = admin.Exec("CREATE DATABASE " + name + " CHARACTER SET utf8mb4"); err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() {
		if _, err := admin.Exec("DROP DATABASE " + name); err != nil {
			t.Error(err)
		}
	})
	cfg.DBName = name
	cfg.MultiStatements = true
	pool, err := sql.Open("mysql", cfg.FormatDSN())
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { pool.Close() })
	goose.SetBaseFS(files)
	t.Cleanup(func() { goose.SetBaseFS(nil) })
	if err = goose.SetDialect("mysql"); err != nil {
		t.Fatal(err)
	}
	if err = goose.Up(pool, "migrations"); err != nil {
		t.Fatal(err)
	}
	seed, err := os.ReadFile("testdata/ai_demo.sql")
	if err != nil {
		t.Fatal(err)
	}
	if _, err = pool.Exec(string(seed)); err != nil {
		t.Fatal(err)
	}
	for i := 1; i <= 3; i++ {
		if _, err = pool.Exec("INSERT INTO sessions(digest,user_id,expires_at) VALUES(?,?,TIMESTAMPADD(HOUR,1,UTC_TIMESTAMP()))", digest(fmt.Sprint(i)), i); err != nil {
			t.Fatal(err)
		}
	}
	return api{pool: pool, q: db.New(pool), ai: &analysisService{provider, 10 * time.Second}}
}

func TestAgentIntegration(t *testing.T) {
	f := &testAgent{transient: true}
	a := fixtureAPI(t, f)
	server := httptest.NewServer(a.handler())
	defer server.Close()
	request := func(actor, method, path, body string, want int) string {
		req, _ := http.NewRequest(method, server.URL+"/api/projects/1/"+path, strings.NewReader(body))
		req.AddCookie(&http.Cookie{Name: cookie, Value: actor})
		req.Header.Set("Content-Type", "application/json")
		res, err := (&http.Client{Timeout: 5 * time.Second}).Do(req)
		if err != nil {
			t.Error(err)
			return ""
		}
		defer res.Body.Close()
		data, err := io.ReadAll(res.Body)
		if err != nil || res.StatusCode != want {
			t.Errorf("%s %s: got %d %s %v", actor, path, res.StatusCode, data, err)
		}
		return string(data)
	}
	run := func() {
		if err := a.processNext(t.Context()); err != nil {
			t.Fatal(err)
		}
	}
	exec := func(q string) {
		if _, err := a.pool.Exec(q); err != nil {
			t.Fatal(err)
		}
	}
	const input = `{"message_id":1}`
	const accept = `{"version":"v1.0","accepted":true}`
	request("1", "POST", "analyses", input, 403)
	request("1", "PUT", "ai-consent", accept, 204)
	request("2", "POST", "analyses", input, 403)
	request("2", "PUT", "ai-consent", accept, 204)
	request("1", "POST", "analyses", `{"message_id":3}`, 404)
	request("2", "POST", "analyses", `{"message_id":2}`, 404)
	request("1", "POST", "analyses", `{"message_id":1,"brief":"x"}`, 400)
	request("3", "POST", "analyses", input, 404)
	var wg sync.WaitGroup
	for _, actor := range []string{"1", "2"} {
		wg.Go(func() {
			if s := request(actor, "POST", "analyses", input, 202); s != `{"id":1}` {
				t.Error(s)
			}
		})
	}
	wg.Wait()
	run()
	exec("UPDATE analyses SET available_at=UTC_TIMESTAMP() WHERE id=1")
	for _, actor := range []string{"1", "2"} {
		wg.Go(func() {
			s := request(actor, "GET", "analyses/1/events", "", 200)
			if !strings.Contains(s, "event:completed") || !strings.Contains(s, `"total_additional_idr":1000000`) {
				t.Error(s)
			}
		})
	}
	time.Sleep(100 * time.Millisecond)
	run()
	wg.Wait()
	if replay := request("2", "GET", "analyses/1/events", "", 200); !strings.Contains(replay, "event:completed") || !strings.Contains(replay, "menunggu_tinjauan") {
		t.Error("missing result on reconnect")
	}
	request("3", "GET", "analyses/1/events", "", 404)
	request("1", "GET", "analyses/no/events", "", 400)
	request("2", "GET", "analyses/1", "", 200)
	if !strings.Contains(request("1", "GET", "analyses", "", 200), "menunggu_tinjauan") {
		t.Error("missing persisted result")
	}
	var count int
	if err := a.pool.QueryRow("SELECT COUNT(*) FROM ai_tool_calls WHERE analysis_id=1").Scan(&count); err != nil || count != 5 {
		t.Fatal(count, err)
	}
	request("2", "POST", "analyses", input, 202)
	f.bad = true
	run()
	if !strings.Contains(request("2", "GET", "analyses/2/events", "", 200), "event:failed") {
		t.Error("expected guardrail failure")
	}
	f.bad = false
	request("1", "POST", "analyses", `{"brief":"Baru"}`, 202)
	if _, err := a.claim(t.Context()); err != nil {
		t.Fatal(err)
	}
	exec("UPDATE analyses SET lease_until=UTC_TIMESTAMP() WHERE id=3")
	run()
	if !strings.Contains(request("1", "GET", "analyses/3", "", 200), "completed") {
		t.Error("lease recovery")
	}
	request("1", "POST", "analyses", input, 202)
	request("2", "PUT", "ai-consent", `{"version":"v1.0","accepted":false}`, 204)
	run()
	if !strings.Contains(request("1", "GET", "analyses/4", "", 200), "failed") {
		t.Error("revoked consent")
	}
	request("2", "PUT", "ai-consent", accept, 204)
	request("2", "POST", "analyses", input, 202)
	f.pause = 100 * time.Millisecond
	a.ai.timeout = 30 * time.Millisecond
	for range 3 {
		exec("UPDATE analyses SET available_at=UTC_TIMESTAMP() WHERE id=5")
		run()
	}
	if !strings.Contains(request("1", "GET", "analyses/5", "", 200), "failed") {
		t.Error("timeout must stop after retries")
	}
	exec("DELETE FROM project_clauses WHERE project_id=1")
	request("2", "POST", "analyses", input, 409)
	if err := goose.Down(a.pool, "migrations"); err != nil {
		t.Fatal(err)
	}
}

func TestDisabledAI(t *testing.T) {
	t.Setenv("GEMINI_API_KEY", "")
	svc, err := configureAI(t.Context())
	if svc != nil || err != nil {
		t.Fatal("missing key should disable analysis only")
	}
}
