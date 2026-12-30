package main

import (
	"bytes"
	"crypto/rand"
	"encoding/hex"
	"fmt"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/gin-gonic/gin"
)

const maxEvidenceBytes = 10 << 20 // 10 MB

var allowedEvidenceTypes = map[string]string{
	"image/png":       ".png",
	"image/jpeg":      ".jpg",
	"image/webp":      ".webp",
	"application/pdf": ".pdf",
}

func (a api) uploadMilestoneProof(c *gin.Context) {
	supabaseURL := strings.TrimRight(strings.TrimSpace(os.Getenv("SUPABASE_URL")), "/")
	serviceKey := strings.TrimSpace(os.Getenv("SUPABASE_SERVICE_ROLE_KEY"))
	bucket := strings.TrimSpace(os.Getenv("SUPABASE_STORAGE_BUCKET"))
	if bucket == "" {
		bucket = "milestone-evidence"
	}
	if supabaseURL == "" || serviceKey == "" {
		fail(c, 503, "Supabase Storage belum dikonfigurasi di server.")
		return
	}

	c.Request.Body = http.MaxBytesReader(c.Writer, c.Request.Body, maxEvidenceBytes+1<<20)
	file, header, err := c.Request.FormFile("file")
	if err != nil {
		fail(c, 400, "File bukti wajib diunggah (maks. 10 MB).")
		return
	}
	defer file.Close()

	data, err := io.ReadAll(io.LimitReader(file, maxEvidenceBytes+1))
	if err != nil {
		fail(c, 400, "Gagal membaca file bukti.")
		return
	}
	if len(data) == 0 || len(data) > maxEvidenceBytes {
		fail(c, 400, "Ukuran file bukti harus antara 1 byte sampai 10 MB.")
		return
	}

	// Sniff actual content type from bytes rather than trusting the client header.
	mimeType := http.DetectContentType(data)
	ext, ok := allowedEvidenceTypes[mimeType]
	if !ok {
		fail(c, 400, "Format file harus PNG, JPG, WebP, atau PDF.")
		return
	}
	note := strings.TrimSpace(c.PostForm("evidence_note"))
	if utf8.RuneCountInString(note) > 1000 {
		fail(c, 400, "Catatan bukti maksimal 1.000 karakter.")
		return
	}

	ctx := c.Request.Context()
	tx, err := a.pool.BeginTx(ctx, nil)
	if failed(c, err) {
		return
	}
	defer tx.Rollback()

	msID, title, status, _, version, ok := a.loadMilestoneForUpdate(c, tx)
	if !ok {
		return
	}
	if status != "Didanai (simulasi)" && status != "Didanai (testnet)" && status != "Perlu revisi" && status != "Menunggu tinjauan" {
		fail(c, 409, "Bukti hanya dapat dikirim setelah milestone didanai.")
		return
	}

	randBuf := make([]byte, 8)
	_, _ = rand.Read(randBuf)
	objectPath := fmt.Sprintf("projects/%d/milestones/%d/%d-%s%s", project(c).ID, msID, time.Now().Unix(), hex.EncodeToString(randBuf), ext)
	uploadURL := fmt.Sprintf("%s/storage/v1/object/%s/%s", supabaseURL, bucket, objectPath)

	req, err := http.NewRequestWithContext(ctx, http.MethodPost, uploadURL, bytes.NewReader(data))
	if failed(c, err) {
		return
	}
	req.Header.Set("Authorization", "Bearer "+serviceKey)
	req.Header.Set("apikey", serviceKey)
	req.Header.Set("Content-Type", mimeType)
	req.Header.Set("x-upsert", "false")

	client := &http.Client{Timeout: 20 * time.Second}
	resp, err := client.Do(req)
	if err != nil {
		fail(c, 502, "Gagal mengunggah bukti ke Supabase Storage.")
		return
	}
	defer resp.Body.Close()
	if resp.StatusCode >= 300 {
		fail(c, 502, "Supabase Storage menolak unggahan file.")
		return
	}

	var eid int64
	if failed(c, tx.QueryRowContext(ctx, "INSERT INTO milestone_evidence(project_id,milestone_id,user_id,evidence_url,evidence_note,storage_path,mime_type,created_at) VALUES($1,$2,$3,'',$4,$5,$6,NOW()) RETURNING id", project(c).ID, msID, user(c).ID, note, bucket+"/"+objectPath, mimeType).Scan(&eid)) {
		return
	}
	publicURL := fmt.Sprintf("/api/evidence/%d", eid)
	if _, err = tx.ExecContext(ctx, "UPDATE milestone_evidence SET evidence_url=$1 WHERE id=$2", publicURL, eid); failed(c, err) {
		return
	}
	if _, err = tx.ExecContext(
		ctx,
		`UPDATE project_milestones
		 SET status = 'Menunggu tinjauan', evidence_url = $1, evidence_note = $2
		 WHERE id = $3 AND project_id = $4`,
		publicURL, note, msID, project(c).ID,
	); failed(c, err) {
		return
	}
	action := fmt.Sprintf("Mengunggah bukti file %s pada %s.", filepath.Base(header.Filename), title)
	if _, err = tx.ExecContext(
		ctx,
		`INSERT INTO project_events (project_id, version, actor, action) VALUES ($1, $2, 'Freelancer', $3)`,
		project(c).ID, version, action,
	); failed(c, err) {
		return
	}
	if failed(c, tx.Commit()) {
		return
	}

	c.JSON(200, gin.H{
		"id":           msID,
		"status":       "Menunggu tinjauan",
		"evidence_url": publicURL,
		"content_type": mimeType,
		"size_bytes":   len(data),
	})
}
