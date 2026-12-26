package main

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"log/slog"
	"strings"
	"time"

	"trustbridge/db"
)

func (a api) runWorker(ctx context.Context) {
	for ctx.Err() == nil {
		err := a.processNext(ctx)
		if err == nil {
			continue
		}
		if !errors.Is(err, sql.ErrNoRows) && ctx.Err() == nil {
			slog.Error("analysis worker", "error", err)
		}
		select {
		case <-ctx.Done():
			return
		case <-time.After(time.Second):
		}
	}
}

// The short local calculation runs under a row lock. Rollback makes the job available again.
func (a api) processNext(ctx context.Context) error {
	tx, err := a.pool.BeginTx(ctx, &sql.TxOptions{Isolation: sql.LevelReadCommitted})
	if err != nil {
		return err
	}
	defer tx.Rollback()
	q := a.q.WithTx(tx)
	job, err := q.NextAnalysis(ctx)
	if err != nil {
		return err
	}
	result := fmt.Sprintf("Simulasi lokal: brief berisi %d kata.", len(strings.Fields(job.Brief)))
	if err = q.FinishAnalysis(ctx, db.FinishAnalysisParams{ID: job.ID, Result: result}); err != nil {
		return err
	}
	return tx.Commit()
}
