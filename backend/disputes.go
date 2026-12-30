package main

import (
	"database/sql"
	"encoding/json"
	"github.com/gin-gonic/gin"
	"strconv"
	"strings"
	"unicode/utf8"
)

func disputeID(c *gin.Context) (int64, bool) {
	id, err := strconv.ParseInt(c.Param("dispute"), 10, 64)
	if err != nil || id <= 0 {
		fail(c, 400, "ID sengketa tidak valid.")
		return 0, false
	}
	return id, true
}

func (a api) listDisputes(c *gin.Context) {
	rows, err := a.pool.QueryContext(c.Request.Context(), `SELECT d.id,d.project_id,p.name,d.milestone_id,m.title,d.state,d.assigned_admin,d.reason,d.decision,d.outcome,d.created_at,d.resolved_at FROM project_disputes d JOIN projects p ON p.id=d.project_id JOIN project_milestones m ON m.id=d.milestone_id ORDER BY d.id DESC LIMIT 200`)
	if failed(c, err) {
		return
	}
	defer rows.Close()
	out := []gin.H{}
	for rows.Next() {
		var id, pid, mid int64
		var name, title, state, reason, decision, outcome string
		var assignee, created, resolved any
		if failed(c, rows.Scan(&id, &pid, &name, &mid, &title, &state, &assignee, &reason, &decision, &outcome, &created, &resolved)) {
			return
		}
		out = append(out, gin.H{"id": id, "project_id": pid, "project_name": name, "milestone_id": mid, "milestone_title": title, "state": state, "assigned_admin": assignee, "reason": reason, "decision": decision, "outcome": outcome, "created_at": created, "resolved_at": resolved})
	}
	if !failed(c, rows.Err()) {
		c.JSON(200, out)
	}
}

func (a api) getDispute(c *gin.Context) {
	id, ok := disputeID(c)
	if !ok {
		return
	}
	ctx := c.Request.Context()
	var pid, mid int64
	var reason, state string
	if failed(c, a.pool.QueryRowContext(ctx, `SELECT project_id,milestone_id,reason,state FROM project_disputes WHERE id=$1`, id).Scan(&pid, &mid, &reason, &state)) {
		return
	}
	evidence := []gin.H{}
	rows, err := a.pool.QueryContext(ctx, `SELECT id,user_id,evidence_url,evidence_note,created_at FROM milestone_evidence WHERE project_id=$1 AND milestone_id=$2 ORDER BY id`, pid, mid)
	if failed(c, err) {
		return
	}
	for rows.Next() {
		var eid int64
		var uid, date any
		var link, note string
		if err = rows.Scan(&eid, &uid, &link, &note, &date); err != nil {
			break
		}
		evidence = append(evidence, gin.H{"id": eid, "user_id": uid, "url": link, "note": note, "created_at": date})
	}
	if err == nil {
		err = rows.Err()
	}
	rows.Close()
	if failed(c, err) {
		return
	}
	agreements := []gin.H{}
	rows, err = a.pool.QueryContext(ctx, `SELECT id,version_number,state,snapshot FROM project_agreements WHERE project_id=$1 ORDER BY version_number DESC LIMIT 100`, pid)
	if failed(c, err) {
		return
	}
	for rows.Next() {
		var aid, version int64
		var state string
		var snapshot []byte
		if err = rows.Scan(&aid, &version, &state, &snapshot); err != nil {
			break
		}
		agreements = append(agreements, gin.H{"id": aid, "version": version, "state": state, "snapshot": json.RawMessage(snapshot)})
	}
	if err == nil {
		err = rows.Err()
	}
	rows.Close()
	if failed(c, err) {
		return
	}
	revisions := []gin.H{}
	rows, err = a.pool.QueryContext(ctx, `SELECT id,requested_by,note,created_at FROM milestone_revision_requests WHERE project_id=$1 AND milestone_id=$2 ORDER BY id`, pid, mid)
	if failed(c, err) {
		return
	}
	for rows.Next() {
		var rid int64
		var uid, date any
		var note string
		if err = rows.Scan(&rid, &uid, &note, &date); err != nil {
			break
		}
		revisions = append(revisions, gin.H{"id": rid, "user_id": uid, "note": note, "created_at": date})
	}
	if err == nil {
		err = rows.Err()
	}
	rows.Close()
	if failed(c, err) {
		return
	}
	rows, err = a.pool.QueryContext(ctx, `SELECT e.id,e.actor_id,e.action,e.note,e.created_at FROM dispute_events e WHERE e.dispute_id=$1 ORDER BY e.id`, id)
	if failed(c, err) {
		return
	}
	defer rows.Close()
	events := []gin.H{}
	for rows.Next() {
		var eid int64
		var uid, date any
		var action, note string
		if failed(c, rows.Scan(&eid, &uid, &action, &note, &date)) {
			return
		}
		events = append(events, gin.H{"id": eid, "actor_id": uid, "action": action, "note": note, "created_at": date})
	}
	if !failed(c, rows.Err()) {
		chain, err := getEscrow(ctx, a.pool, mid, false)
		if err != nil && err != sql.ErrNoRows {
			failed(c, err)
			return
		}
		c.JSON(200, gin.H{"id": id, "project_id": pid, "milestone_id": mid, "state": state, "reason": reason, "escrow": chain, "evidence": evidence, "revisions": revisions, "agreements": agreements, "events": events})
	}
}

func (a api) claimDispute(c *gin.Context) {
	id, ok := disputeID(c)
	if !ok {
		return
	}
	ctx := c.Request.Context()
	tx, err := a.pool.BeginTx(ctx, nil)
	if failed(c, err) {
		return
	}
	defer tx.Rollback()
	res, err := tx.ExecContext(ctx, `UPDATE project_disputes SET state='in_review',assigned_admin=$1 WHERE id=$2 AND state='open'`, user(c).ID, id)
	if failed(c, err) {
		return
	}
	n, err := res.RowsAffected()
	if failed(c, err) {
		return
	}
	if n != 1 {
		fail(c, 409, "Sengketa tidak lagi tersedia untuk diambil.")
		return
	}
	if _, err = tx.ExecContext(ctx, `INSERT INTO dispute_events(dispute_id,actor_id,action) VALUES($1,$2,'claimed')`, id, user(c).ID); failed(c, err) {
		return
	}
	if !failed(c, tx.Commit()) {
		c.Status(204)
	}
}

func (a api) resolveDispute(c *gin.Context) {
	id, ok := disputeID(c)
	if !ok {
		return
	}
	var in struct {
		Decision string `json:"decision" binding:"required"`
		Outcome  string `json:"outcome" binding:"required"`
	}
	if !bind(c, &in) {
		return
	}
	in.Decision = strings.TrimSpace(in.Decision)
	if in.Decision == "" || utf8.RuneCountInString(in.Decision) > 1000 || (in.Outcome != "review" && in.Outcome != "revision") {
		fail(c, 400, "Isi keputusan dan pilih tindak lanjut yang tersedia.")
		return
	}
	ctx := c.Request.Context()
	tx, err := a.pool.BeginTx(ctx, &sql.TxOptions{Isolation: sql.LevelReadCommitted})
	if failed(c, err) {
		return
	}
	defer tx.Rollback()
	var pid, mid int64
	var state string
	var assignee sql.NullInt64
	if failed(c, tx.QueryRowContext(ctx, `SELECT project_id,milestone_id,state,assigned_admin FROM project_disputes WHERE id=$1 FOR UPDATE`, id).Scan(&pid, &mid, &state, &assignee)) {
		return
	}
	if state != "in_review" || !assignee.Valid || assignee.Int64 != user(c).ID {
		fail(c, 403, "Sengketa harus ditangani admin yang mengambilnya.")
		return
	}
	var onchain bool
	if failed(c, tx.QueryRowContext(ctx, "SELECT EXISTS(SELECT 1 FROM milestone_escrows WHERE milestone_id=$1)", mid).Scan(&onchain)) {
		return
	}
	if onchain {
		fail(c, 409, "Konfirmasikan keputusan melalui wallet mediator.")
		return
	}
	next := "Menunggu tinjauan"
	if in.Outcome == "revision" {
		next = "Perlu revisi"
	}
	res, err := tx.ExecContext(ctx, `UPDATE project_milestones SET status=$1 WHERE id=$2 AND project_id=$3 AND status='Sengketa terbuka'`, next, mid, pid)
	if failed(c, err) {
		return
	}
	n, err := res.RowsAffected()
	if failed(c, err) {
		return
	}
	if n != 1 {
		fail(c, 409, "Status milestone sudah berubah.")
		return
	}
	if _, err = tx.ExecContext(ctx, `UPDATE project_disputes SET state='resolved',decision=$1,outcome=$2,resolved_at=NOW() WHERE id=$3`, in.Decision, in.Outcome, id); failed(c, err) {
		return
	}
	if _, err = tx.ExecContext(ctx, `INSERT INTO dispute_events(dispute_id,actor_id,action,note) VALUES($1,$2,'resolved',$3)`, id, user(c).ID, in.Decision); failed(c, err) {
		return
	}
	action := "Sengketa ditutup. " + in.Decision
	if len([]rune(action)) > 600 {
		action = string([]rune(action)[:600])
	}
	if _, err = tx.ExecContext(ctx, `INSERT INTO project_events(project_id,version,actor,action) SELECT id,agreement_version,'Admin',$1 FROM projects WHERE id=$2`, action, pid); failed(c, err) {
		return
	}
	if !failed(c, tx.Commit()) {
		c.Status(204)
	}
}
