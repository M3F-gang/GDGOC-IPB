package main

import (
	"fmt"
	"github.com/gin-gonic/gin"

	"github.com/johnfercher/maroto/v2"
	"github.com/johnfercher/maroto/v2/pkg/components/text"

	"strconv"
	"strings"
	"time"
	"trustbridge/db"
)

func (a api) member(c *gin.Context) {
	id, _ := strconv.ParseInt(c.Param("id"), 10, 64)
	p, err := a.q.ProjectFor(c.Request.Context(), db.ProjectForParams{ProjectID: id, UserID: user(c).ID})
	if failed(c, err) {
		return
	}
	c.Set("project", p)
}
func project(c *gin.Context) db.Project { return c.MustGet("project").(db.Project) }
func (a api) list(c *gin.Context) {
	ps, err := a.q.MyProjects(c.Request.Context(), user(c).ID)
	if failed(c, err) {
		return
	}
	if ps == nil {
		ps = []db.Project{}
	}
	c.JSON(200, ps)
}
func (a api) create(c *gin.Context) {
	var in struct {
		Name string `binding:"required,max=120"`
	}
	if !bind(c, &in) {
		return
	}
	if strings.TrimSpace(in.Name) == "" {
		fail(c, 400, "Isi nama proyek.")
		return
	}
	ctx := c.Request.Context()
	tx, err := a.pool.BeginTx(ctx, nil)
	if failed(c, err) {
		return
	}
	defer tx.Rollback()
	q := a.q.WithTx(tx)
	id, err := q.CreateProject(ctx, strings.TrimSpace(in.Name))
	if failed(c, err) || failed(c, q.AddMember(ctx, db.AddMemberParams{ProjectID: id, UserID: user(c).ID})) {
		return
	}
	err = tx.Commit()
	if !failed(c, err) {
		c.JSON(201, gin.H{"id": id})
	}
}
func (a api) invite(c *gin.Context) {
	var in struct {
		Email string `binding:"required,email"`
	}
	if !bind(c, &in) {
		return
	}
	ctx := c.Request.Context()
	id, err := a.q.Freelancer(ctx, strings.ToLower(in.Email))
	if failed(c, err) {
		return
	}
	err = a.q.AddMember(ctx, db.AddMemberParams{ProjectID: project(c).ID, UserID: id})
	if duplicate(err) {
		fail(c, 409, "Freelancer sudah menjadi anggota.")
		return
	}
	if !failed(c, err) {
		c.JSON(201, gin.H{"id": id})
	}
}
func (a api) pdf(c *gin.Context) {
	p := project(c)
	m := maroto.New()
	m.AddRows(text.NewRow(15, "TrustBridge | Ringkasan proyek"), text.NewRow(25, fmt.Sprintf("Proyek #%d - %s", p.ID, p.Name)), text.NewRow(12, "Diunduh oleh "+user(c).Name+" ("+user(c).Role+")"))
	doc, err := m.Generate()
	if failed(c, err) {
		return
	}
	c.Header("Content-Disposition", "attachment; filename=project.pdf")
	c.Data(200, "application/pdf", doc.GetBytes())
}

func (a api) enqueue(c *gin.Context) {
	var in struct {
		Brief string `binding:"required,max=8000"`
	}
	if !bind(c, &in) {
		return
	}
	ctx := c.Request.Context()
	id, err := a.q.Enqueue(ctx, db.EnqueueParams{ProjectID: project(c).ID, Brief: in.Brief})
	if failed(c, err) {
		return
	}
	c.JSON(202, gin.H{"id": id})
}
func (a api) events(c *gin.Context) {
	id, _ := strconv.ParseInt(c.Param("job"), 10, 64)
	ctx := c.Request.Context()
	t := time.NewTicker(time.Second)
	defer t.Stop()
	c.Header("X-Accel-Buffering", "no")
	for i := 0; i < 60; i++ {
		status, err := a.q.Progress(ctx, db.ProgressParams{ID: id, ProjectID: project(c).ID})
		if err != nil {
			if i == 0 {
				failed(c, err)
			}
			return
		}
		c.SSEvent("progress", status)
		c.Writer.Flush()
		if status.Progress == 100 {
			return
		}
		select {
		case <-ctx.Done():
			return
		case <-t.C:
		}
	}
}
