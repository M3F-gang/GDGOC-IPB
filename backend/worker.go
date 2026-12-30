package main

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"log/slog"
	"os"
	"strconv"
	"time"

	"trustbridge/db"
	"trustbridge/internal/ai"
)

type analysisService struct {
	provider ai.Provider
	timeout  time.Duration
}

func configureAI(ctx context.Context) (*analysisService, error) {
	key := os.Getenv("GEMINI_API_KEY")
	if os.Getenv("AI_ENABLED") == "false" || key == "" {
		slog.Info("AI disabled")
		return nil, nil
	}
	model := os.Getenv("GEMINI_MODEL")
	if model == "" {
		model = "gemini-3.5-flash-lite"
	}
	if limit := os.Getenv("AI_MAX_TOOL_CALLS"); limit != "" && limit != "5" {
		return nil, errors.New("AI_MAX_TOOL_CALLS must be 5 for the five-step agent")
	}
	seconds := 45
	if raw := os.Getenv("AI_TIMEOUT_SECONDS"); raw != "" {
		n, err := strconv.Atoi(raw)
		if err != nil || n < 1 || n > 180 {
			return nil, errors.New("AI_TIMEOUT_SECONDS must be 1..180")
		}
		seconds = n
	}
	provider, err := ai.NewGemini(ctx, key, model)
	if err != nil {
		return nil, errors.New("cannot initialize Gemini")
	}
	return &analysisService{provider, time.Duration(seconds) * time.Second}, nil
}

func (a api) runWorker(ctx context.Context) {
	if a.ai == nil {
		return
	}
	for ctx.Err() == nil {
		err := a.processNext(ctx)
		if err == nil {
			continue
		}
		if !errors.Is(err, sql.ErrNoRows) && ctx.Err() == nil {
			slog.Error("analysis queue failed", "error", err)
		}
		select {
		case <-ctx.Done():
			return
		case <-time.After(time.Second):
		}
	}
}

func (a api) claim(ctx context.Context) (db.NextAnalysisRow, error) {
	var job db.NextAnalysisRow
	tx, err := a.pool.BeginTx(ctx, &sql.TxOptions{Isolation: sql.LevelReadCommitted})
	if err != nil {
		return job, err
	}
	defer tx.Rollback()
	job, err = a.q.WithTx(tx).NextAnalysis(ctx)
	if err != nil {
		return job, err
	}
	job.Attempts++
	_, err = tx.ExecContext(ctx, `UPDATE analyses SET state='running',attempts=$1,lease_until=NOW() + make_interval(secs => $2::int) WHERE id=$3`, job.Attempts, int(a.ai.timeout.Seconds())+10, job.ID)
	if err != nil {
		return job, err
	}
	return job, tx.Commit()
}

var errAgreement = errors.New("agreement changed")

func (a api) processNext(ctx context.Context) error {
	job, err := a.claim(ctx)
	if err != nil {
		return err
	}
	start := time.Now()
	runCtx, cancel := context.WithTimeout(ctx, a.ai.timeout)
	defer cancel()
	auditID, auditErr := a.startAudit(ctx, "scope_analyzer", job.ProjectID, job.RequestedBy.Int64, job.ID, int(job.Attempts))
	if auditErr != nil {
		return auditErr
	}
	run := analysisRun{api: a, job: job, auditID: auditID}
	if job.Attempts <= 3 {
		err = run.execute(runCtx)
	} else {
		err = ai.ErrTemporary
	}
	if err == nil {
		a.finishAudit(auditID, int(job.Attempts), "completed", start)
		slog.Info("analysis completed", "id", job.ID, "ms", time.Since(start).Milliseconds())
		return nil
	}
	if ctx.Err() != nil {
		return ctx.Err()
	}
	state, msg := "failed", "Analisis gagal. Coba lagi."
	switch {
	case errors.Is(err, errAgreement):
		msg = "Kesepakatan, anggota, atau persetujuan berubah. Periksa kembali proyek."
	case errors.Is(err, ai.ErrInvalid), errors.Is(err, ai.ErrTool):
		msg = "Hasil AI tidak dapat diverifikasi. Perjelas permintaan dan coba lagi."
	case errors.Is(err, ai.ErrTemporary), errors.Is(err, context.DeadlineExceeded):
		if job.Attempts < 3 {
			state = "queued"
			msg = ""
		}
	}
	a.finishAudit(auditID, int(job.Attempts), state, start)
	slog.Warn("analysis interrupted", "id", job.ID, "attempt", job.Attempts, "state", state, "reason", msg)
	_, err = a.pool.ExecContext(ctx, `UPDATE analyses SET state=$1,error_message=$2,lease_until=NULL,available_at=NOW() + make_interval(secs => $3::int) WHERE id=$4 AND state='running' AND attempts=$5`, state, msg, job.Attempts*2, job.ID, job.Attempts)
	return err
}

type analysisRun struct {
	api
	job     db.NextAnalysisRow
	auditID int64
	g       agreement
}

func (r *analysisRun) check(ctx context.Context, conn db.DBTX) error {
	g, err := loadAgreement(ctx, conn, r.job.ProjectID, r.job.RequestedBy.Int64, r.job.FreelancerID.Int64)
	if err != nil {
		return err
	}
	if !g.Ready || g.Version != r.job.AgreementVersion || g.freelancer != r.job.FreelancerID.Int64 || (r.g.Version != "" && g.Used != r.g.Used) {
		return errAgreement
	}
	r.g = g
	return nil
}

func (r *analysisRun) execute(ctx context.Context) error {
	if err := r.check(ctx, r.pool); err != nil {
		return err
	}
	brief := ai.Mask(r.job.Brief, r.g.names)
	used := map[string]bool{}
	raw, err := r.ai.provider.Analyze(ctx, brief, func(name string) (json.RawMessage, error) {
		if used[name] || len(used) >= 3 {
			return nil, ai.ErrTool
		}
		switch name {
		case ai.Agreement, ai.Revisions, ai.Rate:
		default:
			return nil, ai.ErrTool
		}
		used[name] = true
		data, err := r.tool(ctx, name, len(used), nil)
		if err == nil && len(used) == 3 {
			_, err = r.pool.ExecContext(ctx, "UPDATE analyses SET progress=GREATEST(progress,65) WHERE id=$1 AND state='running' AND attempts=$2", r.job.ID, r.job.Attempts)
		}
		return data, err
	})
	if err != nil {
		return err
	}
	if len(used) != 3 {
		return ai.ErrTool
	}
	clauses := map[string]bool{}
	for _, c := range r.g.Clauses {
		clauses[c.Code] = true
	}
	items, err := ai.Validate(raw, clauses, r.g.Used < r.g.Quota)
	if err != nil {
		return err
	}
	data, err := r.tool(ctx, ai.Calculate, 4, items)
	if err != nil {
		return err
	}
	return r.save(ctx, data)
}

// A retry reuses committed tool results. The row lock fences off expired workers.
func (r *analysisRun) lock(ctx context.Context) (*sql.Tx, error) {
	tx, err := r.pool.BeginTx(ctx, nil)
	if err != nil {
		return nil, err
	}
	var id int64
	if err = tx.QueryRowContext(ctx, "SELECT id FROM analyses WHERE id=$1 AND state='running' AND attempts=$2 FOR UPDATE", r.job.ID, r.job.Attempts).Scan(&id); err == nil {
		err = r.check(ctx, tx)
	}
	if err != nil {
		tx.Rollback()
		return nil, err
	}
	return tx, nil
}

const recordTool = `INSERT INTO ai_tool_calls(analysis_id,name,position,duration_ms,payload) VALUES($1,$2,$3,$4,$5)`

func (r *analysisRun) tool(ctx context.Context, name string, pos int, items []ai.Item) (out json.RawMessage, retErr error) {
	begin := time.Now()
	state := "completed"
	defer func() {
		if retErr != nil {
			state = "failed"
		}
		r.step(r.auditID, int(r.job.Attempts), name, state, "", begin)
	}()
	tx, err := r.lock(ctx)
	if err != nil {
		return nil, err
	}
	defer tx.Rollback()
	var cached []byte
	err = tx.QueryRowContext(ctx, "SELECT payload FROM ai_tool_calls WHERE analysis_id=$1 AND name=$2", r.job.ID, name).Scan(&cached)
	if err == nil {
		state = "cached"
		return cached, nil
	}
	if !errors.Is(err, sql.ErrNoRows) {
		return nil, err
	}
	start := time.Now()
	result, err := r.compute(ctx, r.q.WithTx(tx), name, items)
	if err != nil {
		return nil, err
	}
	data, err := json.Marshal(result)
	if err != nil {
		return nil, err
	}
	// Each name owns a fixed slot, even when Gemini requests the reads in parallel.
	slot := map[string]int{ai.Agreement: 1, ai.Revisions: 2, ai.Rate: 3, ai.Calculate: 4}[name]
	if _, err = tx.ExecContext(ctx, recordTool, r.job.ID, name, slot, time.Since(start).Milliseconds(), string(data)); err != nil {
		return nil, err
	}
	progress := []int{0, 15, 30, 45, 85}[pos]
	if _, err = tx.ExecContext(ctx, "UPDATE analyses SET progress=GREATEST(progress,$1) WHERE id=$2", progress, r.job.ID); err != nil {
		return nil, err
	}
	return data, tx.Commit()
}

func (r *analysisRun) compute(ctx context.Context, q *db.Queries, name string, items []ai.Item) (any, error) {
	mask := func(s string) string { return ai.Mask(s, r.g.names) }
	switch name {
	case ai.Agreement:
		extra, err := q.AIAdditions(ctx, r.job.ProjectID)
		if err != nil {
			return nil, err
		}
		for i, v := range extra {
			extra[i] = mask(v)
		}
		clauses := append([]db.AIClausesRow(nil), r.g.Clauses...)
		for i, c := range clauses {
			clauses[i].Title = mask(c.Title)
			clauses[i].Detail = mask(c.Detail)
		}
		return map[string]any{"version": r.g.Version, "scope": mask(r.g.Scope), "clauses": clauses, "approved_extras": extra}, nil
	case ai.Revisions:
		history, err := q.AIRevisions(ctx, r.job.ProjectID)
		if err != nil {
			return nil, err
		}
		for i, h := range history {
			history[i].Action = mask(h.Action)
		}
		return map[string]any{"quota": r.g.Quota, "used": r.g.Used, "history": history}, nil
	case ai.Rate:
		return map[string]any{"rate_idr": r.job.RateIdr}, nil
	case ai.Calculate:
		return ai.Quote(r.g.Version, r.job.RateIdr, items), nil
	}
	return nil, ai.ErrTool
}

func (r *analysisRun) save(ctx context.Context, data []byte) (retErr error) {
	begin := time.Now()
	defer func() {
		state := "completed"
		if retErr != nil {
			state = "failed"
		}
		r.step(r.auditID, int(r.job.Attempts), ai.Save, state, "", begin)
	}()
	tx, err := r.lock(ctx)
	if err != nil {
		return err
	}
	defer tx.Rollback()
	start := time.Now()
	if _, err = tx.ExecContext(ctx, `UPDATE analyses SET state='completed',progress=100,recommendation=$1,lease_until=NULL WHERE id=$2`, string(data), r.job.ID); err != nil {
		return err
	}
	if _, err = tx.ExecContext(ctx, recordTool, r.job.ID, ai.Save, 5, time.Since(start).Milliseconds(), "{}"); err != nil {
		return err
	}
	return tx.Commit()
}
