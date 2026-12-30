package main

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"github.com/gin-gonic/gin"
	"strconv"
)

type agreementSnapshot struct {
	Rate          int                   `json:"idr_per_musdc"`
	ProjectID     int64                 `json:"project_id"`
	Name          string                `json:"name"`
	Scope         string                `json:"scope"`
	Budget        uint32                `json:"budget"`
	ApprovedAddon uint32                `json:"approved_addon_value"`
	Deadline      string                `json:"deadline"`
	RevisionQuota uint32                `json:"revision_quota"`
	Clauses       []workspaceClause     `json:"clauses"`
	Milestones    []governanceMilestone `json:"milestones"`
}
type governanceMilestone struct {
	ID           int64  `json:"id"`
	Title        string `json:"title"`
	Deliverable  string `json:"deliverable"`
	Criteria     string `json:"criteria"`
	Amount       uint32 `json:"amount"`
	FreelancerID int64  `json:"freelancer_id"`
}

func (a api) ownerOnly(c *gin.Context) {
	var owner sql.NullInt64
	if failed(c, a.pool.QueryRowContext(c.Request.Context(), `SELECT owner_id FROM projects WHERE id=$1`, project(c).ID).Scan(&owner)) {
		return
	}
	if !owner.Valid || owner.Int64 != user(c).ID {
		fail(c, 403, "Hanya pemilik proyek yang dapat melakukan tindakan ini.")
	}
}

func requireOwner(c *gin.Context, tx *sql.Tx) bool {
	var owner sql.NullInt64
	if failed(c, tx.QueryRowContext(c.Request.Context(), `SELECT owner_id FROM projects WHERE id=$1 FOR UPDATE`, project(c).ID).Scan(&owner)) {
		return false
	}
	if !owner.Valid || owner.Int64 != user(c).ID {
		fail(c, 403, "Hanya pemilik proyek yang dapat melakukan tindakan ini.")
		return false
	}
	return true
}

func (a api) assignMilestone(c *gin.Context) {
	var in struct {
		FreelancerID int64 `json:"freelancer_id" binding:"required,gt=0"`
	}
	if !bind(c, &in) {
		return
	}
	milestone, err := strconv.ParseInt(c.Param("milestoneId"), 10, 64)
	if err != nil || milestone <= 0 {
		fail(c, 400, "ID milestone tidak valid.")
		return
	}
	ctx := c.Request.Context()
	tx, err := a.pool.BeginTx(ctx, nil)
	if failed(c, err) {
		return
	}
	defer tx.Rollback()
	if !requireOwner(c, tx) {
		return
	}
	var ok bool
	err = tx.QueryRowContext(ctx, `SELECT EXISTS(SELECT 1 FROM members m JOIN users u ON u.id=m.user_id WHERE m.project_id=$1 AND m.user_id=$2 AND u.role='Freelancer')`, project(c).ID, in.FreelancerID).Scan(&ok)
	if failed(c, err) {
		return
	}
	if !ok {
		fail(c, 400, "Freelancer belum menjadi anggota proyek.")
		return
	}
	var status string
	var existing sql.NullInt64
	err = tx.QueryRowContext(ctx, `SELECT status,assigned_freelancer_id FROM project_milestones WHERE NOT EXISTS(SELECT 1 FROM milestone_escrows WHERE milestone_id=project_milestones.id) AND project_id=$1 AND id=$2 FOR UPDATE`, project(c).ID, milestone).Scan(&status, &existing)
	if failed(c, err) {
		return
	}
	if status != "Menunggu pendanaan" && existing.Valid {
		fail(c, 409, "Penanggung jawab yang sudah ditetapkan tidak dapat diganti setelah pendanaan.")
		return
	}
	if existing.Valid && existing.Int64 == in.FreelancerID {
		if !failed(c, tx.Commit()) {
			c.Status(204)
		}
		return
	}
	_, err = tx.ExecContext(ctx, `UPDATE project_milestones SET assigned_freelancer_id=$1 WHERE id=$2 AND project_id=$3`, in.FreelancerID, milestone, project(c).ID)
	if failed(c, err) {
		return
	}
	_, err = tx.ExecContext(ctx, `UPDATE project_agreements SET state='superseded' WHERE project_id=$1 AND state IN ('pending','active')`, project(c).ID)
	if failed(c, err) || failed(c, tx.Commit()) {
		return
	}
	c.Status(204)
}

func buildAgreementSnapshot(ctx context.Context, tx *sql.Tx, pid int64) (agreementSnapshot, error) {
	var s agreementSnapshot
	s.Rate = 16000
	err := tx.QueryRowContext(ctx, `SELECT id,name,scope,budget,approved_addon_value,deadline,revision_quota FROM projects WHERE id=$1`, pid).Scan(&s.ProjectID, &s.Name, &s.Scope, &s.Budget, &s.ApprovedAddon, &s.Deadline, &s.RevisionQuota)
	if err != nil {
		return s, err
	}
	s.Clauses = []workspaceClause{}
	rows, err := tx.QueryContext(ctx, `SELECT id,code,title,detail FROM project_clauses WHERE project_id=$1 ORDER BY id`, pid)
	if err != nil {
		return s, err
	}
	for rows.Next() {
		var item workspaceClause
		if err = rows.Scan(&item.ID, &item.Code, &item.Title, &item.Detail); err != nil {
			rows.Close()
			return s, err
		}
		s.Clauses = append(s.Clauses, item)
	}
	err = rows.Err()
	rows.Close()
	if err != nil {
		return s, err
	}
	s.Milestones = []governanceMilestone{}
	rows, err = tx.QueryContext(ctx, `SELECT id,title,deliverable,criteria,amount,assigned_freelancer_id FROM project_milestones WHERE project_id=$1 ORDER BY id`, pid)
	if err != nil {
		return s, err
	}
	for rows.Next() {
		var item governanceMilestone
		var assignee sql.NullInt64
		if err = rows.Scan(&item.ID, &item.Title, &item.Deliverable, &item.Criteria, &item.Amount, &assignee); err != nil {
			rows.Close()
			return s, err
		}
		if assignee.Valid {
			item.FreelancerID = assignee.Int64
		}
		s.Milestones = append(s.Milestones, item)
	}
	err = rows.Err()
	rows.Close()
	return s, err
}

func (a api) createAgreementVersion(c *gin.Context) {
	ctx := c.Request.Context()
	tx, err := a.pool.BeginTx(ctx, nil)
	if failed(c, err) {
		return
	}
	defer tx.Rollback()
	if !requireOwner(c, tx) {
		return
	}
	snapshot, err := buildAgreementSnapshot(ctx, tx, project(c).ID)
	if failed(c, err) {
		return
	}
	if len(snapshot.Clauses) == 0 || len(snapshot.Milestones) == 0 {
		fail(c, 409, "Kesepakatan membutuhkan klausul dan milestone.")
		return
	}
	for _, m := range snapshot.Milestones {
		if m.FreelancerID == 0 {
			fail(c, 409, "Tentukan penanggung jawab setiap milestone.")
			return
		}
	}
	data, err := json.Marshal(snapshot)
	if failed(c, err) {
		return
	}
	var version int
	if failed(c, tx.QueryRowContext(ctx, `SELECT COALESCE(MAX(version_number),0)+1 FROM project_agreements WHERE project_id=$1`, project(c).ID).Scan(&version)) {
		return
	}
	if _, err = tx.ExecContext(ctx, `UPDATE project_agreements SET state='superseded' WHERE project_id=$1 AND state IN ('pending','active')`, project(c).ID); failed(c, err) {
		return
	}
	var id int64
	err = tx.QueryRowContext(ctx, `INSERT INTO project_agreements(project_id,version_number,snapshot,created_by) VALUES($1,$2,$3,$4) RETURNING id`, project(c).ID, version, string(data), user(c).ID).Scan(&id)
	if failed(c, err) || failed(c, tx.Commit()) {
		return
	}
	c.JSON(201, gin.H{"id": id, "version": version, "state": "pending", "snapshot": snapshot})
}

func (a api) agreementVersions(c *gin.Context) {
	rows, err := a.pool.QueryContext(c.Request.Context(), `SELECT id,version_number,state,snapshot,created_at FROM project_agreements WHERE project_id=$1 ORDER BY version_number DESC LIMIT 100`, project(c).ID)
	if failed(c, err) {
		return
	}
	defer rows.Close()
	result := []gin.H{}
	byID := map[int64]gin.H{}
	for rows.Next() {
		var id int64
		var version int
		var state string
		var snapshot []byte
		var created any
		if failed(c, rows.Scan(&id, &version, &state, &snapshot, &created)) {
			return
		}
		entry := gin.H{"id": id, "version": version, "state": state, "snapshot": json.RawMessage(snapshot), "created_at": created, "signatures": []gin.H{}}
		result = append(result, entry)
		byID[id] = entry
	}
	if failed(c, rows.Err()) {
		return
	}
	rows.Close()
	signed, err := a.pool.QueryContext(c.Request.Context(), `SELECT s.agreement_id,s.user_id,s.signed_at FROM agreement_signatures s JOIN project_agreements a ON a.id=s.agreement_id WHERE a.project_id=$1 ORDER BY s.signed_at,s.user_id`, project(c).ID)
	if failed(c, err) {
		return
	}
	defer signed.Close()
	for signed.Next() {
		var agreementID, userID int64
		var signedAt any
		if failed(c, signed.Scan(&agreementID, &userID, &signedAt)) {
			return
		}
		if entry, ok := byID[agreementID]; ok {
			entry["signatures"] = append(entry["signatures"].([]gin.H), gin.H{"user_id": userID, "signed_at": signedAt})
		}
	}
	if !failed(c, signed.Err()) {
		c.JSON(200, result)
	}
}

func (a api) projectParticipants(c *gin.Context) {
	rows, err := a.pool.QueryContext(c.Request.Context(), `SELECT u.id,u.name,u.role,p.owner_id=u.id FROM members m JOIN users u ON u.id=m.user_id JOIN projects p ON p.id=m.project_id WHERE m.project_id=$1 ORDER BY u.id`, project(c).ID)
	if failed(c, err) {
		return
	}
	defer rows.Close()
	participants := []gin.H{}
	for rows.Next() {
		var id int64
		var name, role string
		var owner sql.NullBool
		if failed(c, rows.Scan(&id, &name, &role, &owner)) {
			return
		}
		participants = append(participants, gin.H{"id": id, "name": name, "role": role, "owner": owner.Valid && owner.Bool})
	}
	if !failed(c, rows.Err()) {
		c.JSON(200, participants)
	}
}

func (a api) acceptAgreement(c *gin.Context) {
	id, err := strconv.ParseInt(c.Param("agreement"), 10, 64)
	if err != nil || id <= 0 {
		fail(c, 400, "ID kesepakatan tidak valid.")
		return
	}
	ctx := c.Request.Context()
	tx, err := a.pool.BeginTx(ctx, nil)
	if failed(c, err) {
		return
	}
	defer tx.Rollback()
	var owner sql.NullInt64
	if failed(c, tx.QueryRowContext(ctx, `SELECT owner_id FROM projects WHERE id=$1 FOR UPDATE`, project(c).ID).Scan(&owner)) {
		return
	}
	var state string
	var raw []byte
	if failed(c, tx.QueryRowContext(ctx, `SELECT state,snapshot FROM project_agreements WHERE id=$1 AND project_id=$2 FOR UPDATE`, id, project(c).ID).Scan(&state, &raw)) {
		return
	}
	if state != "pending" {
		fail(c, 409, "Versi ini tidak sedang menunggu persetujuan.")
		return
	}
	var snap agreementSnapshot
	if err = json.Unmarshal(raw, &snap); failed(c, err) {
		return
	}
	required := map[int64]bool{}
	if owner.Valid {
		required[owner.Int64] = true
	}
	for _, m := range snap.Milestones {
		required[m.FreelancerID] = true
	}
	if !required[user(c).ID] {
		fail(c, 403, "Anda bukan pihak yang diminta menyetujui versi ini.")
		return
	}
	if _, err = tx.ExecContext(ctx, `INSERT INTO agreement_signatures(agreement_id,user_id) VALUES($1,$2) ON CONFLICT (agreement_id, user_id) DO NOTHING`, id, user(c).ID); failed(c, err) {
		return
	}
	rows, err := tx.QueryContext(ctx, `SELECT user_id FROM agreement_signatures WHERE agreement_id=$1`, id)
	if failed(c, err) {
		return
	}
	for rows.Next() {
		var uid int64
		if err = rows.Scan(&uid); err != nil {
			break
		}
		delete(required, uid)
	}
	if err == nil {
		err = rows.Err()
	}
	rows.Close()
	if failed(c, err) {
		return
	}
	if len(required) == 0 {
		if _, err = tx.ExecContext(ctx, `UPDATE project_agreements SET state='active' WHERE id=$1 AND state='pending'`, id); failed(c, err) {
			return
		}
		state = "active"
	}
	if !failed(c, tx.Commit()) {
		c.JSON(200, gin.H{"id": id, "state": state, "remaining": len(required)})
	}
}

func activeAgreementForProject(ctx context.Context, tx *sql.Tx, pid int64) error {
	var state string
	err := tx.QueryRowContext(ctx, `SELECT state FROM project_agreements WHERE project_id=$1 ORDER BY version_number DESC LIMIT 1`, pid).Scan(&state)
	if errors.Is(err, sql.ErrNoRows) || err == nil && state != "active" {
		return errAgreementPending
	}
	return err
}

var errAgreementPending = errors.New("persetujuan kesepakatan diperlukan")
