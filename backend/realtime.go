package main

import (
	"bytes"
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"log/slog"
	"net/http"
	"os"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
)

type realtimeConfig struct {
	supabaseURL string
	serviceKey  string
}

func realtimeConfigFromEnv() (realtimeConfig, bool) {
	url := strings.TrimRight(strings.TrimSpace(os.Getenv("SUPABASE_URL")), "/")
	key := strings.TrimSpace(os.Getenv("SUPABASE_SERVICE_ROLE_KEY"))
	if url == "" || key == "" {
		return realtimeConfig{}, false
	}
	return realtimeConfig{supabaseURL: url, serviceKey: key}, true
}

// Derive an unpredictable per-project channel topic from the server secret so
// clients cannot subscribe to another project's broadcast stream without going
// through GET /api/projects/:id/chat/realtime (which enforces project membership).
func realtimeTopicForProject(serviceKey string, projectID int64) string {
	mac := hmac.New(sha256.New, []byte(serviceKey))
	fmt.Fprintf(mac, "trustbridge:chat:%d", projectID)
	return "tb-chat-" + hex.EncodeToString(mac.Sum(nil))[:32]
}

var broadcastChatSignal = publishChatSignal

func publishChatSignal(ctx context.Context, cfg realtimeConfig, topic string, messageID int64) error {
	payload, err := json.Marshal(map[string]any{
		"messages": []map[string]any{
			{
				"topic":   topic,
				"event":   "new_message",
				"private": false,
				// Only broadcast an opaque message ID; never send message text or PII.
				"payload": map[string]any{
					"message_id": messageID,
				},
			},
		},
	})
	if err != nil {
		return err
	}
	endpoint := cfg.supabaseURL + "/realtime/v1/api/broadcast"
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, endpoint, bytes.NewReader(payload))
	if err != nil {
		return err
	}
	req.Header.Set("apikey", cfg.serviceKey)
	req.Header.Set("Authorization", "Bearer "+cfg.serviceKey)
	req.Header.Set("Content-Type", "application/json")

	client := &http.Client{Timeout: 4 * time.Second}
	resp, err := client.Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()
	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		return fmt.Errorf("supabase realtime broadcast status %d", resp.StatusCode)
	}
	return nil
}

func (a api) chatRealtimeInfo(c *gin.Context) {
	cfg, ok := realtimeConfigFromEnv()
	if !ok {
		c.JSON(200, gin.H{"enabled": false, "topic": ""})
		return
	}
	c.JSON(200, gin.H{
		"enabled": true,
		"topic":   realtimeTopicForProject(cfg.serviceKey, project(c).ID),
	})
}

func (a api) notifyChatRealtime(projectID, messageID int64) {
	cfg, ok := realtimeConfigFromEnv()
	if !ok {
		return
	}
	topic := realtimeTopicForProject(cfg.serviceKey, projectID)
	go func() {
		ctx, cancel := context.WithTimeout(context.Background(), 4*time.Second)
		defer cancel()
		if err := broadcastChatSignal(ctx, cfg, topic, messageID); err != nil {
			slog.Warn("realtime broadcast failed", "project_id", projectID, "message_id", messageID, "error", err)
		}
	}()
}
