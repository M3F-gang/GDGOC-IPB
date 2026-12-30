package main

import (
	"context"
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"

	"github.com/DATA-DOG/go-sqlmock"
)

func TestChatRealtimeInfoEndpoint(t *testing.T) {
	h, mock := testAPI(t)

	// Disabled when env vars are unset
	t.Setenv("SUPABASE_URL", "")
	t.Setenv("SUPABASE_SERVICE_ROLE_KEY", "")
	session := expectAccount(mock, customerRole)
	mock.ExpectQuery("name: ProjectFor").WithArgs(int64(3), int64(7)).
		WillReturnRows(sqlmock.NewRows([]string{"id", "name"}).AddRow(3, "Proyek Uji"))
	w := request(t, h, "GET", "/api/projects/3/chat/realtime", "", session, 200)
	var out struct {
		Enabled bool   `json:"enabled"`
		Topic   string `json:"topic"`
	}
	if err := json.Unmarshal(w.Body.Bytes(), &out); err != nil {
		t.Fatal(err)
	}
	if out.Enabled || out.Topic != "" {
		t.Fatalf("expected disabled realtime, got %+v", out)
	}

	// Enabled returns deterministic unpredictable topic per project
	t.Setenv("SUPABASE_URL", "https://example.supabase.co")
	t.Setenv("SUPABASE_SERVICE_ROLE_KEY", "test-service-key")
	session = expectAccount(mock, customerRole)
	mock.ExpectQuery("name: ProjectFor").WithArgs(int64(3), int64(7)).
		WillReturnRows(sqlmock.NewRows([]string{"id", "name"}).AddRow(3, "Proyek Uji"))
	w = request(t, h, "GET", "/api/projects/3/chat/realtime", "", session, 200)
	if err := json.Unmarshal(w.Body.Bytes(), &out); err != nil {
		t.Fatal(err)
	}
	if !out.Enabled || !strings.HasPrefix(out.Topic, "tb-chat-") || len(out.Topic) != 40 {
		t.Fatalf("unexpected enabled realtime response: %+v", out)
	}
	otherTopic := realtimeTopicForProject("test-service-key", 4)
	if otherTopic == out.Topic {
		t.Fatal("different projects must produce distinct topics")
	}
}

func TestPublishChatSignalPayloadHasNoPII(t *testing.T) {
	var capturedBody []byte
	var capturedAuth string
	var capturedPath string
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		capturedPath = r.URL.Path
		capturedAuth = r.Header.Get("Authorization")
		capturedBody, _ = io.ReadAll(r.Body)
		w.WriteHeader(http.StatusAccepted)
	}))
	defer srv.Close()

	cfg := realtimeConfig{supabaseURL: srv.URL, serviceKey: "svc-secret"}
	if err := publishChatSignal(context.Background(), cfg, "tb-chat-abc123", 42); err != nil {
		t.Fatalf("publishChatSignal failed: %v", err)
	}
	if capturedPath != "/realtime/v1/api/broadcast" {
		t.Fatalf("unexpected path: %q", capturedPath)
	}
	if capturedAuth != "Bearer svc-secret" {
		t.Fatalf("unexpected auth header: %q", capturedAuth)
	}
	var parsed struct {
		Messages []struct {
			Topic   string         `json:"topic"`
			Event   string         `json:"event"`
			Payload map[string]any `json:"payload"`
		} `json:"messages"`
	}
	if err := json.Unmarshal(capturedBody, &parsed); err != nil {
		t.Fatal(err)
	}
	if len(parsed.Messages) != 1 || parsed.Messages[0].Topic != "tb-chat-abc123" || parsed.Messages[0].Event != "new_message" {
		t.Fatalf("unexpected broadcast body: %s", string(capturedBody))
	}
	if len(parsed.Messages[0].Payload) != 1 || parsed.Messages[0].Payload["message_id"] != float64(42) {
		t.Fatalf("payload must contain only message_id, got %+v", parsed.Messages[0].Payload)
	}
}
