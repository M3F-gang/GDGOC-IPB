package main

import (
	"database/sql"
	"github.com/gin-gonic/gin"
	"strconv"
)

func (a api) myApplications(c *gin.Context) {
	rows, err := a.pool.QueryContext(c.Request.Context(), `SELECT p.id,p.name,pa.state FROM project_applications pa JOIN projects p ON p.id=pa.project_id WHERE pa.freelancer_id=$1 ORDER BY pa.updated_at DESC`, user(c).ID)
	if failed(c, err) {
		return
	}
	defer rows.Close()
	out := []gin.H{}
	for rows.Next() {
		var id int64
		var name, state string
		if failed(c, rows.Scan(&id, &name, &state)) {
			return
		}
		out = append(out, gin.H{"project_id": id, "name": name, "state": state})
	}
	if !failed(c, rows.Err()) {
		c.JSON(200, out)
	}
}
func (a api) acceptInvitation(c *gin.Context) {
	id, err := strconv.ParseInt(c.Param("id"), 10, 64)
	if err != nil || id <= 0 {
		fail(c, 400, "ID proyek tidak valid.")
		return
	}
	res, err := a.pool.ExecContext(c.Request.Context(), `UPDATE project_applications SET state='accepted_invitation', updated_at=NOW() WHERE project_id=$1 AND freelancer_id=$2 AND state='invited'`, id, user(c).ID)
	if failed(c, err) {
		return
	}
	n, err := res.RowsAffected()
	if failed(c, err) {
		return
	}
	if n != 1 {
		fail(c, 409, "Undangan tidak tersedia.")
		return
	}
	c.Status(204)
}
func (a api) projectApplications(c *gin.Context) {
	rows, err := a.pool.QueryContext(c.Request.Context(), `SELECT u.id,u.name,pa.state FROM project_applications pa JOIN users u ON u.id=pa.freelancer_id WHERE pa.project_id=$1 ORDER BY pa.updated_at DESC`, project(c).ID)
	if failed(c, err) {
		return
	}
	defer rows.Close()
	out := []gin.H{}
	for rows.Next() {
		var id int64
		var name, state string
		if failed(c, rows.Scan(&id, &name, &state)) {
			return
		}
		out = append(out, gin.H{"id": id, "name": name, "state": state})
	}
	if !failed(c, rows.Err()) {
		c.JSON(200, out)
	}
}
func (a api) selectApplicant(c *gin.Context) {
	id, err := strconv.ParseInt(c.Param("freelancer"), 10, 64)
	if err != nil || id <= 0 {
		fail(c, 400, "ID freelancer tidak valid.")
		return
	}
	ctx := c.Request.Context()
	tx, err := a.pool.BeginTx(ctx, &sql.TxOptions{Isolation: sql.LevelReadCommitted})
	if failed(c, err) {
		return
	}
	defer tx.Rollback()
	if !requireOwner(c, tx) {
		return
	}
	var state string
	if failed(c, tx.QueryRowContext(ctx, `SELECT state FROM project_applications WHERE project_id=$1 AND freelancer_id=$2 FOR UPDATE`, project(c).ID, id).Scan(&state)) {
		return
	}
	if state != "applied" && state != "accepted_invitation" {
		fail(c, 409, "Freelancer belum melamar atau menerima undangan.")
		return
	}
	if _, err = tx.ExecContext(ctx, `INSERT INTO members(project_id,user_id) VALUES($1,$2)`, project(c).ID, id); failed(c, err) {
		return
	}
	if _, err = tx.ExecContext(ctx, `UPDATE project_applications SET state='selected', updated_at=NOW() WHERE project_id=$1 AND freelancer_id=$2`, project(c).ID, id); failed(c, err) {
		return
	}
	if !failed(c, tx.Commit()) {
		c.Status(204)
	}
}
