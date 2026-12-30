package main

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"net/http"
	"strconv"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
	"trustbridge/db"
)

type agreement struct {
	Version              string            `json:"version"`
	Scope                string            `json:"scope"`
	Quota                uint32            `json:"revision_quota"`
	Used                 uint32            `json:"revisions_used"`
	Clauses              []db.AIClausesRow `json:"clauses"`
	Consent              bool              `json:"consent"`
	Ready                bool              `json:"ready"`
	Enabled              bool              `json:"enabled"`
	Problem              string            `json:"problem,omitempty"`
	customer, freelancer int64
	rate                 uint32
	names                []string
}

func loadAgreement(ctx context.Context, r db.DBTX, id, actor int64) (agreement, error) {
	var g agreement
	err := r.QueryRowContext(ctx, `SELECT agreement_version,scope,revision_quota,revisions_used FROM projects WHERE id=$1`, id).Scan(&g.Version, &g.Scope, &g.Quota, &g.Used)
	if err != nil {
		return g, err
	}
	rows, err := r.QueryContext(ctx, `SELECT u.id,u.role,u.name,COALESCE(f.display_name,''),COALESCE(f.rate,0),c.user_id IS NOT NULL
 FROM members m JOIN users u ON m.user_id=u.id LEFT JOIN freelancer_profiles f ON f.user_id=u.id
 LEFT JOIN ai_consents c ON c.project_id=m.project_id AND c.user_id=m.user_id AND c.agreement_version=$1
 WHERE m.project_id=$2`, g.Version, id)
	if err != nil {
		return g, err
	}
	defer rows.Close()
	count, accepted := 0, 0
	for rows.Next() {
		var uid int64
		var role, name, alias string
		var rate uint32
		var consent bool
		if err = rows.Scan(&uid, &role, &name, &alias, &rate, &consent); err != nil {
			return g, err
		}
		count++
		g.names = append(g.names, name, alias)
		if consent {
			accepted++
		}
		if uid == actor {
			g.Consent = consent
		}
		switch role {
		case "Freelancer":
			g.freelancer = uid
			g.rate = rate
		case "Pelanggan biasa":
			g.customer = uid
		}
	}
	if err = rows.Err(); err != nil {
		return g, err
	}
	if g.Clauses, err = db.New(r).AIClauses(ctx, id); err != nil {
		return g, err
	}
	switch {
	case len(g.Clauses) == 0 || g.Version == "":
		g.Problem = "Proyek ini belum memiliki klausul kesepakatan."
	case count != 2 || g.customer == 0 || g.freelancer == 0 || g.rate == 0:
		g.Problem = "Analisis memerlukan satu pelanggan dan satu freelancer dengan tarif aktif."
	case actor != g.customer && actor != g.freelancer:
		g.Problem = "Anda tidak terdaftar dalam kesepakatan ini."
	default:
		g.Ready = accepted == 2
	}
	return g, nil
}

func (a api) activeAgreement(c *gin.Context) {
	g, err := loadAgreement(c.Request.Context(), a.pool, project(c).ID, user(c).ID)
	if failed(c, err) {
		return
	}
	g.Enabled = a.ai != nil
	c.JSON(200, g)
}

func (a api) consent(c *gin.Context) {
	var in struct {
		Accepted *bool  `json:"accepted" binding:"required"`
		Version  string `json:"version" binding:"required"`
	}
	if !bind(c, &in) {
		return
	}
	pid, uid := project(c).ID, user(c).ID
	ctx := c.Request.Context()
	if !*in.Accepted {
		_, err := a.pool.ExecContext(ctx, "DELETE FROM ai_consents WHERE project_id=$1 AND user_id=$2", pid, uid)
		if !failed(c, err) {
			c.Status(204)
		}
		return
	}
	g, err := loadAgreement(ctx, a.pool, pid, uid)
	if failed(c, err) {
		return
	}
	if g.Problem != "" {
		fail(c, 409, g.Problem)
		return
	}
	if in.Version != g.Version {
		fail(c, 409, "Versi kesepakatan berubah. Muat ulang proyek.")
		return
	}
	_, err = a.pool.ExecContext(ctx, `INSERT INTO ai_consents(project_id,user_id,agreement_version) VALUES ($1,$2,$3)
 ON CONFLICT (project_id, user_id) DO UPDATE SET agreement_version=EXCLUDED.agreement_version`, pid, uid, g.Version)
	if !failed(c, err) {
		c.Status(204)
	}
}

func (a api) enqueue(c *gin.Context) {
	var in struct {
		MessageID *int64 `json:"message_id"`
		Brief     string `json:"brief" binding:"max=8000"`
	}
	if !bind(c, &in) {
		return
	}
	in.Brief = strings.TrimSpace(in.Brief)
	if (in.MessageID == nil) == (in.Brief == "") || (in.MessageID != nil && *in.MessageID <= 0) {
		fail(c, 400, "Pilih satu pesan atau isi brief.")
		return
	}
	if a.ai == nil {
		fail(c, 503, "Analisis AI belum diaktifkan di server.")
		return
	}
	ctx := c.Request.Context()
	pid, uid := project(c).ID, user(c).ID
	tx, err := a.pool.BeginTx(ctx, nil)
	if failed(c, err) {
		return
	}
	defer tx.Rollback()
	var locked int64
	if failed(c, tx.QueryRowContext(ctx, "SELECT id FROM projects WHERE id=$1 FOR UPDATE", pid).Scan(&locked)) {
		return
	}
	g, err := loadAgreement(ctx, tx, pid, uid)
	if failed(c, err) {
		return
	}
	if g.Problem != "" {
		fail(c, 409, g.Problem)
		return
	}
	if !g.Ready {
		fail(c, 403, "Pelanggan dan freelancer perlu menyetujui analisis AI.")
		return
	}
	if in.MessageID != nil {
		err = tx.QueryRowContext(ctx, "SELECT body FROM messages WHERE project_id=$1 AND id=$2 AND sender_id=$3", pid, *in.MessageID, g.customer).Scan(&in.Brief)
		if failed(c, err) {
			return
		}
		var id int64
		err = tx.QueryRowContext(ctx, `SELECT id FROM analyses WHERE project_id=$1 AND message_id=$2 AND agreement_version=$3 AND freelancer_id=$4 AND state IN ('queued','running') LIMIT 1`, pid, *in.MessageID, g.Version, g.freelancer).Scan(&id)
		if err == nil {
			c.JSON(202, gin.H{"id": id})
			return
		}
		if !errors.Is(err, sql.ErrNoRows) {
			failed(c, err)
			return
		}
	}
	var id int64
	err = tx.QueryRowContext(ctx, `INSERT INTO analyses(project_id,message_id,requested_by,freelancer_id,agreement_version,rate_idr,brief,state,available_at)
 VALUES ($1,$2,$3,$4,$5,$6,$7,'queued',NOW()) RETURNING id`, pid, in.MessageID, uid, g.freelancer, g.Version, g.rate, in.Brief).Scan(&id)
	if failed(c, err) || failed(c, tx.Commit()) {
		return
	}
	c.JSON(202, gin.H{"id": id})
}

type jobState struct {
	ID        int64           `json:"id"`
	MessageID *int64          `json:"message_id"`
	State     string          `json:"state"`
	Progress  int             `json:"progress"`
	Result    json.RawMessage `json:"result,omitempty"`
	Error     string          `json:"error,omitempty"`
}

const stateSQL = `SELECT id,message_id,state,progress,COALESCE(recommendation::text, 'null'),error_message FROM analyses WHERE project_id=$1`

func scanJob(row interface{ Scan(...any) error }) (jobState, error) {
	var j jobState
	var result []byte
	err := row.Scan(&j.ID, &j.MessageID, &j.State, &j.Progress, &result, &j.Error)
	if len(result) > 0 && string(result) != "null" {
		j.Result = result
	}
	return j, err
}

func (a api) analyses(c *gin.Context) {
	pid := project(c).ID
	rows, err := a.pool.QueryContext(c.Request.Context(), stateSQL+` AND state!='legacy'
 AND agreement_version=(SELECT agreement_version FROM projects WHERE id=$2)
 AND EXISTS(SELECT 1 FROM members WHERE project_id=$3 AND user_id=analyses.freelancer_id)
 AND (freelancer_id=$4 OR $5='Pelanggan biasa')
 AND NOT EXISTS(SELECT 1 FROM analyses newer WHERE newer.project_id=analyses.project_id AND newer.message_id=analyses.message_id AND newer.id>analyses.id AND newer.agreement_version=analyses.agreement_version)
 ORDER BY id DESC`, pid, pid, pid, user(c).ID, user(c).Role)
	if failed(c, err) {
		return
	}
	defer rows.Close()
	out := []jobState{}
	for rows.Next() {
		j, err := scanJob(rows)
		if failed(c, err) {
			return
		}
		out = append(out, j)
	}
	if !failed(c, rows.Err()) {
		c.JSON(200, out)
	}
}

func (a api) analysis(c *gin.Context) { a.readJob(c, false) }
func (a api) events(c *gin.Context)   { a.readJob(c, true) }
func (a api) readJob(c *gin.Context, stream bool) {
	id, err := strconv.ParseInt(c.Param("job"), 10, 64)
	if err != nil || id <= 0 {
		fail(c, 400, "ID analisis tidak valid.")
		return
	}
	ctx := c.Request.Context()
	c.Header("X-Accel-Buffering", "no")
	tick := time.NewTicker(500 * time.Millisecond)
	defer tick.Stop()
	token, _ := c.Cookie(cookie)
	last := -1
	for {
		j, err := scanJob(a.pool.QueryRowContext(ctx, stateSQL+` AND id=$2 AND state!='legacy'
   AND EXISTS(SELECT 1 FROM members m JOIN sessions s ON m.user_id=s.user_id WHERE m.project_id=analyses.project_id AND m.user_id=$3 AND s.digest=$4 AND s.expires_at>NOW())
   AND EXISTS(SELECT 1 FROM members m WHERE m.project_id=analyses.project_id AND m.user_id=analyses.freelancer_id)
   AND (freelancer_id=$5 OR $6='Pelanggan biasa')`, project(c).ID, id, user(c).ID, digest(token), user(c).ID, user(c).Role))
		if err != nil {
			if !c.Writer.Written() {
				failed(c, err)
			}
			return
		}
		if !stream {
			c.JSON(http.StatusOK, j)
			return
		}
		done := j.State == "completed" || j.State == "failed"
		if done || last != j.Progress {
			event := "progress"
			if done {
				event = j.State
			}
			c.SSEvent(event, j)
			c.Writer.Flush()
			if done {
				return
			}
			last = j.Progress
		}
		select {
		case <-ctx.Done():
			return
		case <-tick.C:
		}
	}
}
