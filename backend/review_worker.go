package main

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"fmt"
	"log/slog"
	"time"
	"trustbridge/db"
	"trustbridge/internal/ai"
)

func (a api) reviewWorker(ctx context.Context) {
	if a.ai == nil {
		return
	}
	tick := time.NewTicker(3 * time.Second)
	defer tick.Stop()
	for {
		select {
		case <-ctx.Done():
			return
		case <-tick.C:
			if err := a.processReview(ctx); err != nil && !errors.Is(err, sql.ErrNoRows) {
				slog.Warn("review queue failed", "error", err)
			}
		}
	}
}
func (a api) processReview(ctx context.Context) error {
	_, err := a.pool.ExecContext(ctx, `UPDATE ai_runs r SET state=CASE WHEN NOT v.current_source THEN 'cancelled' WHEN v.consented THEN 'queued' ELSE 'waiting_consent' END FROM review_access v WHERE r.id=v.id AND r.state IN('waiting_consent','queued') AND (NOT v.current_source OR (v.consented AND r.state='waiting_consent') OR (NOT v.consented AND r.state='queued'))`)
	if err != nil {
		return err
	}
	var j reviewJob
	err = a.pool.QueryRowContext(ctx, `UPDATE ai_runs SET state='running',model=$1,attempts=attempts+1,progress=5,available_at=NOW()+make_interval(secs=>$2::int) WHERE id=(
 SELECT id FROM ai_runs WHERE agent IN('evidence_mapper','dispute_summarizer') AND state IN('queued','running') AND available_at<=NOW() ORDER BY available_at,id FOR UPDATE SKIP LOCKED LIMIT 1)
 RETURNING id,agent,project_id,milestone_id,agreement_id,source_id,attempts`, modelName(), int(a.ai.timeout.Seconds())+15).Scan(&j.ID, &j.Agent, &j.PID, &j.Mid, &j.Agreement, &j.Source, &j.Attempt)
	if err != nil {
		return err
	}
	start := time.Now()
	run, cancel := context.WithTimeout(ctx, a.ai.timeout)
	defer cancel()
	if j.Attempt <= 3 {
		err = a.executeReport(run, j)
	} else {
		err = ai.ErrTemporary
	}
	if err == nil {
		a.step(j.ID, j.Attempt, "agent", "completed", "", start)
		return nil
	}
	state, code := "failed", "invalid_report"
	if errors.Is(err, errAgreement) {
		state = "cancelled"
		code = "consent_or_source_changed"
	} else if errors.Is(err, ai.ErrTemporary) || errors.Is(err, context.DeadlineExceeded) {
		code = "provider_timeout"
		if j.Attempt < 3 {
			state = "queued"
		}
	}
	a.step(j.ID, j.Attempt, "agent", state, code, start)
	_, err = a.pool.ExecContext(ctx, `UPDATE ai_runs SET state=$2,error_code=$3,available_at=NOW()+interval '5 seconds',finished_at=CASE WHEN $2='queued' THEN NULL ELSE NOW() END WHERE id=$1 AND attempts=$4`, j.ID, state, code, j.Attempt)
	return err
}
func checkReview(ctx context.Context, r db.DBTX, j reviewJob) error {
	var ok bool
	if err := r.QueryRowContext(ctx, `SELECT consented AND current_source AND state='running' AND attempts=$2 FROM review_access v JOIN ai_runs r USING(id) WHERE v.id=$1`, j.ID, j.Attempt).Scan(&ok); err != nil {
		return err
	}
	if !ok {
		return errAgreement
	}
	return nil
}
func (a api) executeReport(ctx context.Context, j reviewJob) error {
	provider, ok := a.ai.provider.(ai.ReportProvider)
	if !ok {
		return ai.ErrInvalid
	}
	check := func() error { return checkReview(ctx, a.pool, j) }
	if err := check(); err != nil {
		return err
	}
	data, err := a.sources(ctx, j)
	if err != nil {
		return err
	}
	names := []string{"get_milestone_criteria", "get_milestone_evidence", "get_repository_checkpoint", "get_revision_history"}
	save := "save_evidence_report"
	query := "INSERT INTO evidence_reports(evidence_id,agreement_id,report) VALUES($1,$2,$3)"
	if j.Agent == summarizer {
		names = []string{"get_dispute_context", "get_signed_agreement", "get_chat_timeline", "get_dispute_evidence"}
		save = "save_dispute_summary"
		query = "INSERT INTO dispute_summaries(dispute_id,agreement_id,report) VALUES($1,$2,$3)"
	}
	left := map[string]bool{}
	for _, n := range names {
		left[n] = true
	}
	read := func(name string) (json.RawMessage, error) {
		start := time.Now()
		if !left[name] {
			a.step(j.ID, j.Attempt, "rejected_tool", "failed", "not_allowed", start)
			return nil, ai.ErrTool
		}
		if er := check(); er != nil {
			return nil, er
		}
		delete(left, name)
		rows := data.Tools[name]
		if rows == nil {
			rows = map[string]string{}
		}
		value, er := json.Marshal(rows)
		if er != nil {
			return nil, er
		}
		a.step(j.ID, j.Attempt, name, "completed", fmt.Sprintf("source #%d, %d refs", j.Source, len(rows)), start)
		_, er = a.pool.ExecContext(ctx, "UPDATE ai_runs SET progress=$2 WHERE id=$1 AND attempts=$3", j.ID, 20*(4-len(left)), j.Attempt)
		return value, er
	}
	raw, err := provider.Report(ctx, j.Agent, names, read, &data.File, check)
	if err != nil {
		return err
	}
	if len(left) != 0 {
		return ai.ErrTool
	}
	report, err := data.validate(j.Agent, raw)
	if err != nil {
		return err
	}
	start := time.Now()
	tx, err := a.pool.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()
	if _, err = tx.ExecContext(ctx, "SELECT id FROM project_milestones WHERE id=$1 FOR UPDATE", j.Mid); err != nil {
		return err
	}
	if _, err = tx.ExecContext(ctx, "SELECT user_id FROM report_consents WHERE agreement_id=$1 FOR SHARE", j.Agreement); err != nil {
		return err
	}
	if err = checkReview(ctx, tx, j); err != nil {
		return err
	}
	if _, err = tx.ExecContext(ctx, query, j.Source, j.Agreement, string(report)); err != nil {
		return err
	}
	if _, err = tx.ExecContext(ctx, "UPDATE ai_runs SET state='completed',progress=100,error_code='',finished_at=NOW() WHERE id=$1", j.ID); err != nil {
		return err
	}
	if err = tx.Commit(); err == nil {
		a.step(j.ID, j.Attempt, save, "completed", fmt.Sprint("source #", j.Source), start)
	}
	return err
}
