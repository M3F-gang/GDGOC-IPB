package main

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"github.com/gin-gonic/gin"
	"log/slog"
	"regexp"
	"strconv"
	"strings"
	"time"
	"trustbridge/internal/ai"
)

func (a api) connectRepository(c *gin.Context) {
	var in struct {
		URL string `json:"url" binding:"required,max=1024"`
	}
	if !bind(c, &in) {
		return
	}
	addr, err := parseRepositoryAddress(in.URL)
	if err != nil {
		fail(c, 400, err.Error())
		return
	}
	repo, err := newRepositoryClient().inspect(c.Request.Context(), addr)
	if err != nil {
		fail(c, 422, err.Error())
		return
	}
	snapshotData := captureRepositorySnapshot(c.Request.Context(), addr, repo.Commit)
	tx, err := a.pool.BeginTx(c.Request.Context(), nil)
	if failed(c, err) {
		return
	}
	defer tx.Rollback()
	_, err = tx.ExecContext(c.Request.Context(), `INSERT INTO project_repositories(project_id,host,path,branch_name) VALUES($1,$2,$3,$4)`, project(c).ID, repo.Host, repo.Path, repo.Branch)
	if duplicate(err) {
		fail(c, 409, "Proyek sudah memiliki repository.")
		return
	}
	if failed(c, err) {
		return
	}
	_, err = tx.ExecContext(c.Request.Context(), `INSERT INTO repository_checkpoints(project_id,commit_hash,files_json) VALUES($1,$2,$3)`, project(c).ID, repo.Commit, nullableJSON(snapshotData))
	if failed(c, err) || failed(c, tx.Commit()) {
		return
	}
	c.JSON(201, gin.H{"host": repo.Host, "path": repo.Path, "branch": repo.Branch, "commit": repo.Commit})
}

func (a api) repositoryStatus(c *gin.Context) {
	var host, path, branch string
	err := a.pool.QueryRowContext(c.Request.Context(), `SELECT host,path,branch_name FROM project_repositories WHERE project_id=$1`, project(c).ID).Scan(&host, &path, &branch)
	if errors.Is(err, sql.ErrNoRows) {
		c.JSON(200, gin.H{"connected": false, "checkpoints": []any{}})
		return
	}
	if failed(c, err) {
		return
	}
	rows, err := a.pool.QueryContext(c.Request.Context(), `SELECT id,milestone_id,commit_hash,previous_hash,state,changes_json,error_message,created_at FROM repository_checkpoints WHERE project_id=$1 ORDER BY id DESC LIMIT 100`, project(c).ID)
	if failed(c, err) {
		return
	}
	defer rows.Close()
	checkpoints := []gin.H{}
	for rows.Next() {
		var id int64
		var milestone sql.NullInt64
		var hash string
		var previous, state, message string
		var changes []byte
		var date any
		if failed(c, rows.Scan(&id, &milestone, &hash, &previous, &state, &changes, &message, &date)) {
			return
		}
		var m any
		if milestone.Valid {
			m = milestone.Int64
		}
		var decoded any
		if len(changes) > 0 {
			_ = json.Unmarshal(changes, &decoded)
		}
		checkpoints = append(checkpoints, gin.H{"id": id, "milestone_id": m, "commit": hash, "previous": previous, "state": state, "changes": decoded, "error": message, "created_at": date})
	}
	if failed(c, rows.Err()) {
		return
	}
	var own bool
	err = a.pool.QueryRowContext(c.Request.Context(), `SELECT EXISTS(SELECT 1 FROM repository_ai_consents WHERE project_id=$1 AND user_id=$2)`, project(c).ID, user(c).ID).Scan(&own)
	if failed(c, err) {
		return
	}
	consentRows, err := a.pool.QueryContext(c.Request.Context(), `SELECT u.role FROM repository_ai_consents rc JOIN members m USING(user_id,project_id) JOIN users u ON u.id=rc.user_id WHERE rc.project_id=$1 AND NOT EXISTS(SELECT 1 FROM members m2 LEFT JOIN repository_ai_consents c USING(project_id,user_id) WHERE m2.project_id=m.project_id AND m2.user_id<>m.user_id AND c.user_id IS NULL AND u.role='Freelancer')`, project(c).ID)
	if failed(c, err) {
		return
	}
	defer consentRows.Close()
	var customerConsent, freelancerConsent bool
	for consentRows.Next() {
		var role string
		if failed(c, consentRows.Scan(&role)) {
			return
		}
		switch role {
		case "Pelanggan biasa":
			customerConsent = true
		case "Freelancer":
			freelancerConsent = true
		}
	}
	if failed(c, consentRows.Err()) {
		return
	}
	var filesJSON []byte
	_ = a.pool.QueryRowContext(c.Request.Context(), `SELECT files_json FROM repository_checkpoints WHERE project_id=$1 ORDER BY id DESC LIMIT 1`, project(c).ID).Scan(&filesJSON)
	snapshot, _ := decodeSnapshot(filesJSON)
	files := snapshotMetadata(snapshot.Files)
	c.JSON(200, gin.H{"connected": true, "host": host, "path": path, "branch": branch, "checkpoints": checkpoints, "consent": own, "customer_consent": customerConsent, "freelancer_consent": freelancerConsent, "ready": customerConsent && freelancerConsent, "files": files, "file_count": len(files), "repository_truncated": snapshot.Truncated})
}

func (a api) retryCheckpoint(c *gin.Context) {
	id, err := strconv.ParseInt(c.Param("checkpoint"), 10, 64)
	if err != nil || id < 1 {
		fail(c, 400, "ID checkpoint tidak valid.")
		return
	}
	var host, path, previous, savedCommit string
	err = a.pool.QueryRowContext(c.Request.Context(), `SELECT r.host,r.path,c.previous_hash,c.commit_hash FROM repository_checkpoints c JOIN project_repositories r ON r.project_id=c.project_id WHERE c.id=$1 AND c.project_id=$2 AND c.state='failed'`, id, project(c).ID).Scan(&host, &path, &previous, &savedCommit)
	if failed(c, err) {
		return
	}
	repo, err := newRepositoryClient().inspect(c.Request.Context(), repositoryAddress{host, path})
	if err != nil {
		fail(c, 422, err.Error())
		return
	}
	if previous == "" {
		err = a.pool.QueryRowContext(c.Request.Context(), `SELECT commit_hash FROM repository_checkpoints WHERE project_id=$1 AND id<$2 AND state IN ('baseline','recorded') ORDER BY id DESC LIMIT 1`, project(c).ID, id).Scan(&previous)
		if failed(c, err) {
			return
		}
	}
	if savedCommit != "" {
		repo.Commit = savedCommit
	}
	comparison, err := newRepositoryClient().compare(c.Request.Context(), repositoryAddress{host, path}, previous, repo.Commit)
	if err != nil {
		fail(c, 422, err.Error())
		return
	}
	data, err := json.Marshal(comparison)
	if failed(c, err) {
		return
	}
	snapshotData := captureRepositorySnapshot(c.Request.Context(), repositoryAddress{host, path}, repo.Commit)
	result, err := a.pool.ExecContext(c.Request.Context(), `UPDATE repository_checkpoints SET commit_hash=$1,previous_hash=$2,changes_json=$3,files_json=COALESCE($4,files_json),state='recorded',error_message='' WHERE id=$5 AND project_id=$6 AND state='failed' AND NOT EXISTS (SELECT 1 FROM repository_checkpoints newer WHERE newer.project_id=$7 AND newer.id>$8 AND newer.state='recorded')`, repo.Commit, previous, string(data), nullableJSON(snapshotData), id, project(c).ID, project(c).ID, id)
	if failed(c, err) {
		return
	}
	count, err := result.RowsAffected()
	if failed(c, err) {
		return
	}
	if count != 1 {
		fail(c, 409, "Checkpoint sudah berubah atau ada checkpoint yang lebih baru.")
		return
	}
	c.Status(204)
}

func (a api) repositoryConsent(c *gin.Context) {
	var in struct {
		Accepted *bool `json:"accepted" binding:"required"`
	}
	if !bind(c, &in) {
		return
	}
	var err error
	if *in.Accepted {
		_, err = a.pool.ExecContext(c.Request.Context(), `INSERT INTO repository_ai_consents(project_id,user_id) VALUES($1,$2) ON CONFLICT (project_id, user_id) DO NOTHING`, project(c).ID, user(c).ID)
	} else {
		_, err = a.pool.ExecContext(c.Request.Context(), `DELETE FROM repository_ai_consents WHERE project_id=$1 AND user_id=$2`, project(c).ID, user(c).ID)
	}
	if !failed(c, err) {
		c.Status(204)
	}
}

type observerProvider interface {
	Observe(context.Context, string, ai.Read) (string, error)
}

var secretLine = regexp.MustCompile(`(?i)(api[_-]?key|secret|password|token|authorization|private[_-]?key|AIza[0-9A-Za-z_-]{20}|ghp_[A-Za-z0-9]+)`)

func redactPatch(input string, names []string) string {
	lines := strings.Split(input, "\n")
	for i, line := range lines {
		if secretLine.MatchString(line) {
			lines[i] = "[baris sensitif disamarkan]"
		} else {
			lines[i] = ai.Mask(line, names)
		}
	}
	return strings.Join(lines, "\n")
}

func (a api) observeRepository(c *gin.Context) {
	var in struct {
		Question string `json:"question" binding:"required,max=1000"`
	}
	if !bind(c, &in) {
		return
	}
	in.Question = strings.TrimSpace(in.Question)
	if in.Question == "" {
		fail(c, 400, "Tulis pertanyaan terlebih dahulu.")
		return
	}
	if a.ai == nil {
		fail(c, 503, "AI belum diaktifkan.")
		return
	}
	provider, ok := a.ai.provider.(observerProvider)
	if !ok {
		fail(c, 503, "Pengamat AI tidak tersedia.")
		return
	}
	g, err := loadAgreement(c.Request.Context(), a.pool, project(c).ID, user(c).ID)
	if failed(c, err) {
		return
	}
	var ready bool
	err = a.pool.QueryRowContext(c.Request.Context(), `SELECT count(*)>=2 AND bool_and(rc.user_id IS NOT NULL) FROM members m LEFT JOIN repository_ai_consents rc USING(project_id,user_id) WHERE m.project_id=$1`, project(c).ID).Scan(&ready)
	if failed(c, err) {
		return
	}
	if g.Problem != "" {
		fail(c, 409, g.Problem)
		return
	}
	if !ready {
		fail(c, 403, "Pelanggan dan freelancer harus menyetujui analisis repository.")
		return
	}
	var id int64
	var previous, commit, state string
	var changes, filesJSON []byte
	err = a.pool.QueryRowContext(c.Request.Context(), `SELECT id,previous_hash,commit_hash,state,changes_json,files_json FROM repository_checkpoints WHERE project_id=$1 ORDER BY id DESC LIMIT 1`, project(c).ID).Scan(&id, &previous, &commit, &state, &changes, &filesJSON)
	if errors.Is(err, sql.ErrNoRows) {
		fail(c, 409, "Belum ada checkpoint repository.")
		return
	}
	if failed(c, err) {
		return
	}
	if state == "failed" {
		fail(c, 409, "Checkpoint terbaru gagal diperiksa.")
		return
	}
	if len(filesJSON) == 0 {
		var host, path string
		if err = a.pool.QueryRowContext(c.Request.Context(), `SELECT host,path FROM project_repositories WHERE project_id=$1`, project(c).ID).Scan(&host, &path); failed(c, err) {
			return
		}
		filesJSON = captureRepositorySnapshot(c.Request.Context(), repositoryAddress{Host: host, Path: path}, commit)
		if len(filesJSON) == 0 {
			fail(c, 502, "Gagal memuat seluruh berkas repository. Coba lagi.")
			return
		}
		if _, err = a.pool.ExecContext(c.Request.Context(), `UPDATE repository_checkpoints SET files_json=$1 WHERE id=$2 AND project_id=$3`, string(filesJSON), id, project(c).ID); failed(c, err) {
			return
		}
	}
	snapshot, err := decodeSnapshot(filesJSON)
	if err != nil {
		fail(c, 500, "Data snapshot repository tidak valid.")
		return
	}
	comparison := repositoryComparison{Files: []repositoryChange{}}
	if len(changes) > 0 && json.Unmarshal(changes, &comparison) != nil {
		fail(c, 500, "Data checkpoint tidak valid.")
		return
	}
	for i := range comparison.Files {
		f := &comparison.Files[i]
		if sensitiveRepositoryPath(f.Path) {
			f.Patch = ""
			comparison.Truncated = true
		} else {
			f.Patch = redactPatch(f.Patch, g.names)
		}
	}
	aiFiles := make([]repositoryFile, 0, len(snapshot.Files))
	for _, file := range snapshot.Files {
		if file.Content != "" {
			if sensitiveRepositoryPath(file.Path) {
				file.Content = ""
			} else {
				file.Content = redactPatch(file.Content, g.names)
			}
		}
		aiFiles = append(aiFiles, file)
	}
	var target string
	_ = a.pool.QueryRowContext(c.Request.Context(), `SELECT CONCAT(m.title,': ',m.deliverable,' ',m.criteria) FROM repository_checkpoints cp JOIN project_milestones m ON m.id=cp.milestone_id WHERE cp.id=$1 AND cp.project_id=$2`, id, project(c).ID).Scan(&target)
	rows, err := a.pool.QueryContext(c.Request.Context(), `SELECT action FROM project_events WHERE project_id=$1 ORDER BY id DESC LIMIT 20`, project(c).ID)
	if failed(c, err) {
		return
	}
	notes := []string{}
	for rows.Next() {
		var note string
		if failed(c, rows.Scan(&note)) {
			rows.Close()
			return
		}
		notes = append(notes, ai.Mask(note, g.names))
	}
	if failed(c, rows.Err()) {
		rows.Close()
		return
	}
	rows.Close()
	outputs := map[string]any{
		"ambil_checkpoint": map[string]any{"id": id, "previous": previous, "commit": commit, "state": state},
		"ambil_repository": map[string]any{
			"commit":     commit,
			"file_count": len(aiFiles),
			"files":      aiFiles,
			"truncated":  snapshot.Truncated,
			"limitation": "Isi file biner, file .env, kunci privat, dan baris sensitif tidak disertakan. Data dapat terpotong bila melebihi batas ukuran.",
		},
		"ambil_perubahan":        map[string]any{"files": comparison.Files, "truncated": comparison.Truncated, "limitation": "Patch dapat tidak tersedia untuk file biner, Bitbucket, atau data terpotong."},
		"ambil_target_milestone": map[string]any{"target": ai.Mask(target, g.names)},
		"ambil_catatan_progres":  map[string]any{"catatan": notes},
	}
	used := map[string]bool{}
	ctx, cancel := context.WithTimeout(c.Request.Context(), a.ai.timeout)
	defer cancel()
	start := time.Now()
	auditID, err := a.startAudit(ctx, "repository_observer", project(c).ID, user(c).ID, 0, 1)
	if failed(c, err) {
		return
	}
	auditState := "failed"
	defer func() { a.finishAudit(auditID, 1, auditState, start) }()
	answer, err := provider.Observe(ctx, ai.Mask(in.Question, g.names), func(name string) (json.RawMessage, error) {
		value, ok := outputs[name]
		if !ok || used[name] || len(used) >= 5 {
			return nil, ai.ErrTool
		}
		used[name] = true
		begin := time.Now()
		out, er := json.Marshal(value)
		state := "completed"
		if er != nil {
			state = "failed"
		}
		a.step(auditID, 1, name, state, "", begin)
		return out, er
	})
	if err != nil {
		status, message := observerFailure(err)
		var providerErr ai.ObserverProviderError
		if errors.As(err, &providerErr) {
			slog.Warn("repository observer failed", "project_id", project(c).ID, "checkpoint_id", id, "reason", "provider_http", "provider_status", providerErr.Code)
		} else {
			slog.Warn("repository observer failed", "project_id", project(c).ID, "checkpoint_id", id, "reason", observerFailureReason(err))
		}
		fail(c, status, message)
		return
	}
	for i := range comparison.Files {
		comparison.Files[i].Patch = ""
	}
	citations := observerCitations(previous, commit, comparison.Files, len(snapshot.Files))
	citationsJSON, _ := json.Marshal(citations)
	savedAt := time.Now().UTC().Truncate(time.Second)
	var savedID int64
	err = a.pool.QueryRowContext(c.Request.Context(), `INSERT INTO repository_observer_answers(project_id,user_id,question,answer,citations_json,commit_hash,previous_hash,created_at) VALUES($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id`, project(c).ID, user(c).ID, in.Question, answer, string(citationsJSON), commit, previous, savedAt).Scan(&savedID)
	if failed(c, err) {
		return
	}
	auditState = "completed"
	_, _ = a.pool.ExecContext(c.Request.Context(), `DELETE FROM repository_observer_answers WHERE project_id=$1 AND created_at<=NOW()-INTERVAL '24 hours'`, project(c).ID)
	c.JSON(200, gin.H{
		"id":                   savedID,
		"created_at":           savedAt.Format(time.RFC3339),
		"citations":            citations,
		"answer":               answer,
		"checkpoint_id":        id,
		"previous":             previous,
		"commit":               commit,
		"files":                snapshotMetadata(snapshot.Files),
		"changed_files":        comparison.Files,
		"file_count":           len(snapshot.Files),
		"repository_truncated": snapshot.Truncated,
		"limitation":           "Fungsi tidak dijalankan atau diuji. Isi biner, file sensitif, dan baris rahasia tidak dikirim ke AI.",
	})
}

func observerCitations(previous, commit string, changed []repositoryChange, fileCount int) []string {
	citations := []string{}
	short := func(hash string) string {
		if len(hash) > 12 {
			return hash[:12]
		}
		return hash
	}
	if commit != "" {
		citations = append(citations, "Commit "+short(commit))
	}
	if previous != "" {
		citations = append(citations, "Sebelumnya "+short(previous))
	}
	seen := map[string]bool{}
	added := 0
	for _, file := range changed {
		if file.Path == "" || seen[file.Path] {
			continue
		}
		seen[file.Path] = true
		if added < 6 {
			citations = append(citations, file.Path)
		}
		added++
	}
	if added > 6 {
		citations = append(citations, "+"+strconv.Itoa(added-6)+" berkas berubah")
	}
	if added == 0 && fileCount > 0 {
		citations = append(citations, strconv.Itoa(fileCount)+" berkas diperiksa")
	}
	return citations
}

func (a api) listRepositoryObservations(c *gin.Context) {
	ctx := c.Request.Context()
	_, _ = a.pool.ExecContext(ctx, `DELETE FROM repository_observer_answers WHERE project_id=$1 AND created_at<=NOW()-INTERVAL '24 hours'`, project(c).ID)
	rows, err := a.pool.QueryContext(ctx, `SELECT id,question,answer,citations_json,commit_hash,created_at FROM repository_observer_answers WHERE project_id=$1 AND created_at>NOW()-INTERVAL '24 hours' ORDER BY id DESC LIMIT 50`, project(c).ID)
	if failed(c, err) {
		return
	}
	defer rows.Close()
	answers := []gin.H{}
	for rows.Next() {
		var id int64
		var question, answer, commit string
		var citations []byte
		var createdAt time.Time
		if failed(c, rows.Scan(&id, &question, &answer, &citations, &commit, &createdAt)) {
			return
		}
		list := []string{}
		if len(citations) > 0 {
			_ = json.Unmarshal(citations, &list)
		}
		answers = append(answers, gin.H{
			"id":         id,
			"question":   question,
			"answer":     answer,
			"citations":  list,
			"commit":     commit,
			"created_at": createdAt.UTC().Format(time.RFC3339),
		})
	}
	if failed(c, rows.Err()) {
		return
	}
	c.JSON(200, gin.H{"answers": answers})
}

func observerFailureReason(err error) string {
	switch {
	case errors.Is(err, context.DeadlineExceeded):
		return "timeout"
	case errors.Is(err, context.Canceled):
		return "canceled"
	case errors.Is(err, ai.ErrTool):
		return "invalid_tool_call"
	case errors.Is(err, ai.ErrInvalid):
		return "invalid_response"
	default:
		return "provider_unavailable"
	}
}

func observerFailure(err error) (int, string) {
	if errors.Is(err, context.DeadlineExceeded) {
		return 504, "Gemini membutuhkan waktu terlalu lama. Coba lagi atau periksa AI_TIMEOUT_SECONDS di backend."
	}
	var providerErr ai.ObserverProviderError
	if errors.As(err, &providerErr) {
		switch providerErr.Code {
		case 429:
			return 429, "Batas penggunaan Gemini tercapai atau terlalu banyak permintaan. Periksa kuota dan coba lagi."
		case 401, 403:
			return 502, "Gemini menolak akses. Periksa API key dan izin proyek Google."
		case 404:
			return 502, "Model Gemini tidak ditemukan. Periksa GEMINI_MODEL di backend."
		case 400:
			return 502, "Gemini menolak permintaan analisis. Periksa konfigurasi model di backend."
		case 500, 502, 503, 504:
			return 503, "Gemini sedang sibuk atau tidak tersedia. Coba lagi beberapa saat."
		}
	}
	if errors.Is(err, ai.ErrTool) || errors.Is(err, ai.ErrInvalid) {
		return 502, "Respons Gemini tidak dapat diverifikasi. Coba ajukan pertanyaan lagi."
	}
	return 502, "Layanan Gemini tidak dapat dihubungi. Periksa koneksi backend dan coba lagi."
}
