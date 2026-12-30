package main

import (
	"github.com/gin-gonic/gin"
	"strconv"
)

func (a api) milestoneHistory(c *gin.Context) {
	id, err := strconv.ParseInt(c.Param("milestoneId"), 10, 64)
	if err != nil || id <= 0 {
		fail(c, 400, "ID milestone tidak valid.")
		return
	}
	ctx := c.Request.Context()
	var allowed bool
	if failed(c, a.pool.QueryRowContext(ctx, `SELECT EXISTS(SELECT 1 FROM project_milestones m JOIN projects p ON p.id=m.project_id WHERE m.id=$1 AND m.project_id=$2 AND (p.owner_id=$3 OR m.assigned_freelancer_id=$4))`, id, project(c).ID, user(c).ID, user(c).ID).Scan(&allowed)) {
		return
	}
	if !allowed {
		fail(c, 404, "Milestone tidak ditemukan.")
		return
	}
	rows, err := a.pool.QueryContext(ctx, `SELECT id,user_id,evidence_url,evidence_note,created_at FROM milestone_evidence WHERE project_id=$1 AND milestone_id=$2 ORDER BY id`, project(c).ID, id)
	if failed(c, err) {
		return
	}
	evidence := []gin.H{}
	for rows.Next() {
		var entryID int64
		var userID, created any
		var link, note string
		if err = rows.Scan(&entryID, &userID, &link, &note, &created); err != nil {
			break
		}
		evidence = append(evidence, gin.H{"id": entryID, "user_id": userID, "url": link, "note": note, "created_at": created})
	}
	if err == nil {
		err = rows.Err()
	}
	rows.Close()
	if failed(c, err) {
		return
	}
	rows, err = a.pool.QueryContext(ctx, `SELECT id,requested_by,note,created_at FROM milestone_revision_requests WHERE project_id=$1 AND milestone_id=$2 ORDER BY id`, project(c).ID, id)
	if failed(c, err) {
		return
	}
	defer rows.Close()
	revisions := []gin.H{}
	for rows.Next() {
		var entryID, uid int64
		var note string
		var created any
		if failed(c, rows.Scan(&entryID, &uid, &note, &created)) {
			return
		}
		revisions = append(revisions, gin.H{"id": entryID, "requested_by": uid, "note": note, "created_at": created})
	}
	if !failed(c, rows.Err()) {
		c.JSON(200, gin.H{"evidence": evidence, "revisions": revisions})
	}
}
