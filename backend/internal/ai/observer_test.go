package ai

import (
	"context"
	"encoding/json"
	"fmt"
	"google.golang.org/genai"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"testing"
	"time"
)

func TestObserverToolCalls(t *testing.T) {
	for _, bad := range []bool{false, true} {
		calls := 0
		server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			var req struct{ Tools []any }
			if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
				t.Error(err)
			}
			w.Header().Set("Content-Type", "application/json")
			if len(req.Tools) > 0 {
				names := []string{"ambil_checkpoint", "ambil_repository", "ambil_perubahan", "ambil_target_milestone", "ambil_catatan_progres"}
				if bad {
					names = append(names, "simpan_rekomendasi", "ambil_checkpoint")
				}
				var parts []string
				for _, name := range names {
					parts = append(parts, fmt.Sprintf(`{"functionCall":{"name":%q,"args":{}}}`, name))
				}
				fmt.Fprintf(w, `{"candidates":[{"content":{"role":"model","parts":[%s]}}]}`, strings.Join(parts, ","))
			} else {
				fmt.Fprint(w, `{"candidates":[{"content":{"role":"model","parts":[{"text":"Perubahan tersedia."}]}}]}`)
			}
		}))
		client, err := genai.NewClient(t.Context(), &genai.ClientConfig{APIKey: "fake", Backend: genai.BackendGeminiAPI, HTTPOptions: genai.HTTPOptions{BaseURL: server.URL}})
		if err != nil {
			t.Fatal(err)
		}
		result, err := (&Gemini{client, "test"}).Observe(t.Context(), "Ada perubahan?", func(string) (json.RawMessage, error) { calls++; return json.RawMessage(`{"value":1}`), nil })
		server.Close()
		if bad && (err != ErrTool || calls != 0) || !bad && (err != nil || calls != 5 || result != "Perubahan tersedia.") {
			t.Fatalf("result=%q err=%v calls=%d", result, err, calls)
		}
	}
}

func TestObserverRetriesTransient(t *testing.T) {
	attempts := 0
	server := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		attempts++
		w.Header().Set("Content-Type", "application/json")
		if attempts == 1 {
			w.WriteHeader(http.StatusServiceUnavailable)
			fmt.Fprint(w, `{"error":{"code":503,"message":"unavailable","status":"UNAVAILABLE"}}`)
			return
		}
		var req struct{ Tools []any }
		if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
			t.Error(err)
		}
		if len(req.Tools) > 0 {
			names := []string{"ambil_checkpoint", "ambil_repository", "ambil_perubahan", "ambil_target_milestone", "ambil_catatan_progres"}
			var parts []string
			for _, name := range names {
				parts = append(parts, fmt.Sprintf(`{"functionCall":{"name":%q,"args":{}}}`, name))
			}
			fmt.Fprintf(w, `{"candidates":[{"content":{"role":"model","parts":[%s]}}]}`, strings.Join(parts, ","))
			return
		}
		fmt.Fprint(w, `{"candidates":[{"content":{"role":"model","parts":[{"text":"Perubahan tersedia."}]}}]}`)
	}))
	client, err := genai.NewClient(t.Context(), &genai.ClientConfig{APIKey: "fake", Backend: genai.BackendGeminiAPI, HTTPOptions: genai.HTTPOptions{BaseURL: server.URL}})
	if err != nil {
		t.Fatal(err)
	}
	result, err := (&Gemini{client, "test"}).Observe(t.Context(), "Ada perubahan?", func(string) (json.RawMessage, error) { return json.RawMessage(`{"value":1}`), nil })
	server.Close()
	if err != nil || attempts != 3 || result != "Perubahan tersedia." {
		t.Fatalf("result=%q err=%v attempts=%d", result, err, attempts)
	}
}

func TestLiveObserver(t *testing.T) {
	if os.Getenv("AI_LIVE_TEST") != "1" || os.Getenv("GEMINI_API_KEY") == "" {
		t.Skip("opt-in Gemini smoke test")
	}
	ctx, cancel := context.WithTimeout(t.Context(), 45*time.Second)
	defer cancel()
	g, err := NewGemini(ctx, os.Getenv("GEMINI_API_KEY"), "gemini-3.5-flash-lite")
	if err != nil {
		t.Fatal("Gemini setup failed")
	}
	names := map[string]bool{}
	answer, err := g.Observe(ctx, "Apa yang berubah?", func(name string) (json.RawMessage, error) {
		names[name] = true
		return json.RawMessage(`{"data":"contoh fiktif: file src/login.tsx ditambahkan"}`), nil
	})
	if err != nil || len(names) != 5 || answer == "" {
		t.Fatalf("observer smoke test failed: %v; calls=%d", err, len(names))
	}
}
