package main

import (
	"context"
	"encoding/json"
	"github.com/gin-gonic/gin"
	"log/slog"
	"net/http"
	"os"
	"strconv"
	"strings"
	"time"
)

const mapper = "evidence_mapper"
const summarizer = "dispute_summarizer"

func modelName() string {
	v := os.Getenv("GEMINI_MODEL")
	if v == "" {
		return "gemini-3.5-flash-lite"
	}
	return v
}
func (a api) step(id int64, attempt int, name, state, ref string, start time.Time) {
	ctx, cancel := context.WithTimeout(context.Background(), 3*time.Second)
	defer cancel()
	_, err := a.pool.ExecContext(ctx, `INSERT INTO ai_run_steps(run_id,attempt,name,state,ref,duration_ms) VALUES($1,$2,$3,$4,$5,$6)`, id, attempt, name, state, ref, time.Since(start).Milliseconds())
	if err != nil {
		slog.Error("audit step unavailable", "run", id, "step", name)
	}
}
func (a api) startAudit(ctx context.Context, agent string, pid, actor, source int64, attempt int) (int64, error) {
	var id int64
	err := a.pool.QueryRowContext(ctx, `INSERT INTO ai_runs(agent,project_id,actor_id,source_id,attempts,state,model)
 VALUES($1,$2,$3,COALESCE(NULLIF($4::bigint,0),nextval('ai_runs_id_seq')),$5,'running',$6)
 ON CONFLICT(agent,source_id) DO UPDATE SET attempts=excluded.attempts,state='running',finished_at=NULL RETURNING id`, agent, pid, actor, source, attempt, modelName()).Scan(&id)
	return id, err
}
func (a api) finishAudit(id int64, attempt int, state string, start time.Time) {
	a.step(id, attempt, "agent", state, "", start)
	_, err := a.pool.Exec(`UPDATE ai_runs SET state=$2,finished_at=NOW(),progress=CASE WHEN $2='completed' THEN 100 ELSE progress END WHERE id=$1 AND attempts=$3`, id, state, attempt)
	if err != nil {
		slog.Error("audit unavailable", "run", id)
	}
}
func (a api) auditAPI(c *gin.Context) {
	ctx := c.Request.Context()
	var data []byte
	var err error
	switch {
	case strings.HasSuffix(c.FullPath(), "/metrics"):
		err = a.pool.QueryRowContext(ctx, `SELECT json_build_object('total',COUNT(*),'completed',COUNT(*) FILTER(WHERE state='completed'),'failed',COUNT(*) FILTER(WHERE state='failed'),'avg_ms',COALESCE(round(avg(extract(epoch from (finished_at-created_at))*1000)),0)) FROM ai_runs`).Scan(&data)
	case strings.HasSuffix(c.FullPath(), "/steps"):
		err = a.pool.QueryRowContext(ctx, `SELECT COALESCE(json_agg(s ORDER BY id),'[]') FROM ai_run_steps s WHERE run_id=$1`, c.Param("run")).Scan(&data)
	case c.Param("run") != "":
		err = a.pool.QueryRowContext(ctx, `SELECT row_to_json(r) FROM ai_runs r WHERE id=$1`, c.Param("run")).Scan(&data)
	default:
		page, _ := strconv.Atoi(c.Query("page"))
		err = a.pool.QueryRowContext(ctx, `SELECT COALESCE(json_agg(r),'[]') FROM (SELECT * FROM ai_runs WHERE ($1='' OR agent=$1) AND ($2='' OR state=$2) AND ($3='' OR project_id::text=$3) AND ($4='' OR to_char(created_at AT TIME ZONE 'Asia/Jakarta','YYYY-MM-DD')=$4) ORDER BY id DESC LIMIT 25 OFFSET $5) r`, c.Query("agent"), c.Query("state"), c.Query("project"), c.Query("date"), max(0, page-1)*25).Scan(&data)
	}
	if !failed(c, err) {
		c.Data(200, "application/json", data)
	}
}
func (a api) reportConsent(c *gin.Context, ag int64, purpose string, yes bool) {
	if purpose != mapper && purpose != summarizer {
		fail(c, 400, "Tujuan tidak valid.")
		return
	}
	ctx := c.Request.Context()
	uid := user(c).ID
	var allowed bool
	if failed(c, a.pool.QueryRowContext(ctx, `SELECT EXISTS(SELECT 1 FROM project_agreements a JOIN agreement_signatures s ON s.agreement_id=a.id WHERE a.project_id=$1 AND a.id=$2 AND s.user_id=$3)`, project(c).ID, ag, uid).Scan(&allowed)) {
		return
	}
	if !allowed {
		fail(c, 403, "Kesepakatan tidak sesuai.")
		return
	}
	q := `DELETE FROM report_consents WHERE agreement_id=$1 AND user_id=$2 AND purpose=$3`
	if yes {
		q = `INSERT INTO report_consents(agreement_id,user_id,purpose) VALUES($1,$2,$3) ON CONFLICT DO NOTHING`
	}
	if _, err := a.pool.ExecContext(ctx, q, ag, uid, purpose); !failed(c, err) {
		c.Status(204)
	}
}
func (a api) reviewTarget(c *gin.Context) (mid, ag, did int64, ok bool) {
	ctx := c.Request.Context()
	var err error
	if c.Param("dispute") != "" {
		did, ok = disputeID(c)
		if !ok {
			return
		}
		err = a.pool.QueryRowContext(ctx, `SELECT milestone_id FROM project_disputes WHERE id=$1 AND assigned_admin=$2`, did, user(c).ID).Scan(&mid)
	} else {
		mid, _ = strconv.ParseInt(c.Param("milestoneId"), 10, 64)
		err = a.pool.QueryRowContext(ctx, `SELECT COALESCE(e.agreement_id,(SELECT id FROM project_agreements WHERE project_id=p.id AND state='active' ORDER BY id DESC LIMIT 1),0)
 FROM project_milestones m JOIN projects p ON p.id=m.project_id LEFT JOIN milestone_escrows e ON e.milestone_id=m.id WHERE m.id=$1 AND p.id=$2 AND $3 IN(p.owner_id,m.assigned_freelancer_id)`, mid, project(c).ID, user(c).ID).Scan(&ag)
	}
	ok = !failed(c, err)
	return
}
func (a api) reports(c *gin.Context) {
	mid, ag, did, ok := a.reviewTarget(c)
	if !ok {
		return
	}
	ctx := c.Request.Context()
	var data, consents []byte
	kind := mapper
	if did > 0 {
		kind = summarizer
	}
	err := a.pool.QueryRowContext(ctx, `SELECT COALESCE(json_agg(x),'[]') FROM (
 SELECT r.id,r.agent,r.state,r.progress,r.error_code,r.source_id,r.agreement_id,v.current_source,v.consented,
 CASE WHEN r.agent='evidence_mapper' THEN (SELECT report FROM evidence_reports WHERE evidence_id=r.source_id ORDER BY id DESC LIMIT 1)
 ELSE (SELECT report FROM dispute_summaries WHERE dispute_id=r.source_id ORDER BY id DESC LIMIT 1) END AS report
 FROM ai_runs r JOIN review_access v ON v.id=r.id WHERE r.milestone_id=$1 AND r.agent=$2 AND ($3::bigint=0 OR r.source_id=$3) ORDER BY r.id DESC LIMIT 50) x`, mid, kind, did).Scan(&data)
	if failed(c, err) {
		return
	}
	if failed(c, a.pool.QueryRowContext(ctx, `SELECT COALESCE(json_agg(purpose),'[]') FROM report_consents WHERE agreement_id=$1 AND user_id=$2`, ag, user(c).ID).Scan(&consents)) {
		return
	}
	c.JSON(200, gin.H{"agreement_id": ag, "consents": json.RawMessage(consents), "runs": json.RawMessage(data), "enabled": a.ai != nil})
}
func (a api) retryReview(c *gin.Context) {
	mid, _, did, ok := a.reviewTarget(c)
	if !ok {
		return
	}
	if a.ai == nil {
		fail(c, 503, "AI belum aktif.")
		return
	}
	kind := mapper
	if did > 0 {
		kind = summarizer
	}
	var id int64
	err := a.pool.QueryRowContext(c.Request.Context(), `UPDATE ai_runs r SET state='queued',attempts=0,available_at=NOW(),finished_at=NULL,error_code='',progress=0,actor_id=$4
 FROM review_access v WHERE r.id=v.id AND r.milestone_id=$1 AND r.agent=$2 AND ($3::bigint=0 OR r.source_id=$3) AND v.consented AND v.current_source AND r.state IN ('failed','cancelled','completed','waiting_consent') RETURNING r.id`, mid, kind, did, user(c).ID).Scan(&id)
	if !failed(c, err) {
		c.JSON(202, gin.H{"id": id})
	}
}
func (a api) reviewProgress(c *gin.Context) {
	ctx := c.Request.Context()
	token, _ := c.Cookie(cookie)
	last := ""
	for {
		var data []byte
		var state string
		err := a.pool.QueryRowContext(ctx, `SELECT json_build_object('id',r.id,'state',state,'progress',progress,'error_code',error_code),state FROM ai_runs r JOIN review_access v ON v.id=r.id JOIN sessions s ON s.user_id=$1 AND s.digest=$2 AND s.expires_at>NOW() WHERE r.id=$3 AND r.project_id=$4 AND r.agent='evidence_mapper' AND s.user_id IN (v.owner_id,v.assigned_freelancer_id)`, user(c).ID, digest(token), c.Param("run"), project(c).ID).Scan(&data, &state)
		if err != nil {
			if !c.Writer.Written() {
				failed(c, err)
			}
			return
		}
		if !strings.HasSuffix(c.FullPath(), "/events") {
			c.Data(http.StatusOK, "application/json", data)
			return
		}
		if last != string(data) {
			c.SSEvent("progress", json.RawMessage(data))
			c.Writer.Flush()
			last = string(data)
		}
		if state != "running" && state != "queued" {
			return
		}
		select {
		case <-ctx.Done():
			return
		case <-time.After(time.Second):
		}
	}
}
