package main

import (
	"github.com/gin-gonic/gin"
	"strconv"
	"strings"
	"time"
	"unicode/utf8"
)

type chatMessage struct {
	ID         int64     `json:"id"`
	ProjectID  int64     `json:"project_id"`
	SenderID   int64     `json:"sender_id"`
	SenderName string    `json:"sender_name"`
	SenderRole string    `json:"sender_role"`
	Body       string    `json:"body"`
	CreatedAt  time.Time `json:"created_at"`
}

func (a api) listMessages(c *gin.Context) {
	// Reject non-numeric cursors instead of silently returning the entire history.
	afterRaw := strings.TrimSpace(c.Query("after"))
	var after int64
	if afterRaw != "" {
		parsed, err := strconv.ParseInt(afterRaw, 10, 64)
		if err != nil || parsed < 0 {
			fail(c, 400, "Parameter after tidak valid.")
			return
		}
		after = parsed
	}
	rows, err := a.pool.QueryContext(
		c.Request.Context(),
		`SELECT m.id, m.project_id, m.sender_id, u.name, u.role, m.body, m.created_at
		 FROM messages m
		 JOIN users u ON u.id = m.sender_id
		 WHERE m.project_id = $1 AND m.id > $2
		 ORDER BY m.id ASC
		 LIMIT 200`,
		project(c).ID,
		after,
	)
	if failed(c, err) {
		return
	}
	defer rows.Close()
	out := make([]chatMessage, 0)
	for rows.Next() {
		var m chatMessage
		if failed(c, rows.Scan(&m.ID, &m.ProjectID, &m.SenderID, &m.SenderName, &m.SenderRole, &m.Body, &m.CreatedAt)) {
			return
		}
		out = append(out, m)
	}
	if failed(c, rows.Err()) {
		return
	}
	c.JSON(200, out)
}

func (a api) postMessage(c *gin.Context) {
	var in struct {
		Body string `json:"body" binding:"required"`
	}
	if !bind(c, &in) {
		return
	}
	body := strings.TrimSpace(in.Body)
	if body == "" {
		fail(c, 400, "Pesan tidak boleh kosong.")
		return
	}
	if utf8.RuneCountInString(body) > 2000 {
		fail(c, 400, "Pesan maksimal 2000 karakter.")
		return
	}
	u := user(c)
	p := project(c)
	ctx := c.Request.Context()
	var id int64
	err := a.pool.QueryRowContext(
		ctx,
		`INSERT INTO messages (project_id, sender_id, body) VALUES ($1, $2, $3) RETURNING id`,
		p.ID,
		u.ID,
		body,
	).Scan(&id)
	if failed(c, err) {
		return
	}
	var m chatMessage
	err = a.pool.QueryRowContext(
		ctx,
		`SELECT m.id, m.project_id, m.sender_id, u.name, u.role, m.body, m.created_at
		 FROM messages m
		 JOIN users u ON u.id = m.sender_id
		 WHERE m.id = $1 AND m.project_id = $2`,
		id,
		p.ID,
	).Scan(&m.ID, &m.ProjectID, &m.SenderID, &m.SenderName, &m.SenderRole, &m.Body, &m.CreatedAt)
	if failed(c, err) {
		return
	}
	a.notifyChatRealtime(p.ID, m.ID)
	c.JSON(201, m)
}
