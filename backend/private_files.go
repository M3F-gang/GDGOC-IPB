package main

import (
	"context"
	"errors"
	"github.com/gin-gonic/gin"
	"io"
	"net/http"
	"os"
	"strings"
	"time"
)

func evidenceData(ctx context.Context, path, mime string) ([]byte, error) {
	if path == "" || strings.Contains(path, "..") || allowedEvidenceTypes[mime] == "" {
		return nil, errors.New("invalid object")
	}
	req, err := http.NewRequestWithContext(ctx, "GET", strings.TrimRight(os.Getenv("SUPABASE_URL"), "/")+"/storage/v1/object/authenticated/"+path, nil)
	if err != nil {
		return nil, err
	}
	key := os.Getenv("SUPABASE_SERVICE_ROLE_KEY")
	req.Header.Set("apikey", key)
	if !strings.HasPrefix(key, "sb_secret_") {
		req.Header.Set("Authorization", "Bearer "+key)
	}
	res, err := (&http.Client{Timeout: 15 * time.Second, CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}).Do(req)
	if err != nil {
		return nil, err
	}
	defer res.Body.Close()
	data, err := io.ReadAll(io.LimitReader(res.Body, maxEvidenceBytes+1))
	if err != nil || res.StatusCode != 200 || len(data) > maxEvidenceBytes || http.DetectContentType(data) != mime {
		return nil, errors.New("file unavailable")
	}
	return data, nil
}
func (a api) readEvidence(c *gin.Context) {
	var path, mime string
	err := a.pool.QueryRowContext(c.Request.Context(), `SELECT e.storage_path,e.mime_type FROM milestone_evidence e JOIN project_milestones m ON m.id=e.milestone_id JOIN projects p ON p.id=m.project_id
 WHERE e.id=$1 AND e.storage_path IS NOT NULL AND (p.owner_id=$2 OR m.assigned_freelancer_id=$2 OR ($3='Admin' AND EXISTS(SELECT 1 FROM project_disputes d WHERE d.milestone_id=m.id AND d.assigned_admin=$2)))`, c.Param("evidence"), user(c).ID, user(c).Role).Scan(&path, &mime)
	if failed(c, err) {
		return
	}
	data, err := evidenceData(c.Request.Context(), path, mime)
	if err != nil {
		fail(c, 502, "Bukti tidak tersedia.")
		return
	}
	c.Header("Cache-Control", "no-store")
	c.Header("X-Content-Type-Options", "nosniff")
	c.Header("Content-Security-Policy", "sandbox")
	c.Data(200, mime, data)
}
