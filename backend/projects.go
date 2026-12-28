package main

import (
	"fmt"
	"github.com/gin-gonic/gin"

	"github.com/johnfercher/maroto/v2"
	"github.com/johnfercher/maroto/v2/pkg/components/text"

	"net/mail"
	"strconv"
	"strings"
	"time"
	"unicode/utf8"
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
		Name          string `json:"name" binding:"required,max=120"`
		Category      string `json:"category"`
		Scope         string `json:"scope"`
		Budget        uint32 `json:"budget"`
		Deadline      string `json:"deadline"`
		RevisionQuota uint32 `json:"revision_quota"`
	}
	if !bind(c, &in) {
		return
	}
	name := strings.TrimSpace(in.Name)
	if name == "" {
		fail(c, 400, "Isi nama proyek.")
		return
	}
	scope := strings.TrimSpace(in.Scope)
	if utf8.RuneCountInString(scope) > 2000 {
		fail(c, 400, "Deskripsi kebutuhan maksimal 2.000 karakter.")
		return
	}
	deadline := strings.TrimSpace(in.Deadline)
	if deadline == "" {
		deadline = "Menyesuaikan"
	}
	if utf8.RuneCountInString(deadline) > 60 {
		fail(c, 400, "Tenggat maksimal 60 karakter.")
		return
	}
	category := normalizeCategory(in.Category)
	quota := in.RevisionQuota
	if quota == 0 {
		quota = 2
	}
	if quota > 10 {
		quota = 10
	}
	hasRichMeta := in.Budget > 0 || scope != "" || strings.TrimSpace(in.Category) != "" || strings.TrimSpace(in.Deadline) != "" || in.RevisionQuota > 0

	ctx := c.Request.Context()
	tx, err := a.pool.BeginTx(ctx, nil)
	if failed(c, err) {
		return
	}
	defer tx.Rollback()
	q := a.q.WithTx(tx)
	var id int64
	if hasRichMeta {
		res, execErr := tx.ExecContext(
			ctx,
			`INSERT INTO projects (name, category, scope, budget, deadline, revision_quota, agreement_version)
			 VALUES (?, ?, ?, ?, ?, ?, 'v1.0')`,
			name, category, scope, in.Budget, deadline, quota,
		)
		if failed(c, execErr) {
			return
		}
		id, err = res.LastInsertId()
		if failed(c, err) {
			return
		}
	} else {
		id, err = q.CreateProject(ctx, name)
		if failed(c, err) {
			return
		}
	}
	if failed(c, q.AddMember(ctx, db.AddMemberParams{ProjectID: id, UserID: user(c).ID})) {
		return
	}
	if hasRichMeta {
		clauseDetail := scope
		if clauseDetail == "" {
			clauseDetail = "Ruang lingkup awal sesuai judul proyek dan catatan kedua pihak."
		}
		if _, err = tx.ExecContext(
			ctx,
			`INSERT INTO project_clauses (project_id, code, title, detail) VALUES (?, 'Klausul 1', 'Ruang lingkup utama', ?)`,
			id, clauseDetail,
		); failed(c, err) {
			return
		}
		revDetail := fmt.Sprintf("Termasuk maksimal %d putaran revisi minor. Penambahan fitur di luar lingkup memerlukan persetujuan tertulis.", quota)
		if _, err = tx.ExecContext(
			ctx,
			`INSERT INTO project_clauses (project_id, code, title, detail) VALUES (?, 'Klausul 2', 'Batas revisi & tambahan', ?)`,
			id, revDetail,
		); failed(c, err) {
			return
		}
		part1 := in.Budget / 2
		part2 := in.Budget - part1
		if _, err = tx.ExecContext(
			ctx,
			`INSERT INTO project_milestones (project_id, title, deliverable, criteria, amount, due_date, status)
			 VALUES (?, 'Tahap 1: Desain & Struktur Awal', 'Rancangan tampilan dan struktur halaman utama.', 'Disetujui pelanggan sesuai ruang lingkup.', ?, ?, 'Menunggu pendanaan')`,
			id, part1, deadline,
		); failed(c, err) {
			return
		}
		if _, err = tx.ExecContext(
			ctx,
			`INSERT INTO project_milestones (project_id, title, deliverable, criteria, amount, due_date, status)
			 VALUES (?, 'Tahap 2: Implementasi & Uji Akhir', 'Hasil akhir responsif dan siap ditinjau.', 'Berfungsi sesuai kriteria kesepakatan.', ?, ?, 'Menunggu pendanaan')`,
			id, part2, deadline,
		); failed(c, err) {
			return
		}
		if _, err = tx.ExecContext(
			ctx,
			`INSERT INTO project_events (project_id, version, actor, action) VALUES (?, 'v1.0', 'Klien', 'Draf proyek dibuat dan siap ditinjau freelancer.')`,
			id,
		); failed(c, err) {
			return
		}
	}
	err = tx.Commit()
	if !failed(c, err) {
		c.JSON(201, gin.H{"id": id})
	}
}
func (a api) invite(c *gin.Context) {
	var in struct {
		Email        string `json:"email"`
		FreelancerID int64  `json:"freelancer_id"`
	}
	if !bind(c, &in) {
		return
	}
	ctx := c.Request.Context()
	var id int64
	var err error
	if in.FreelancerID > 0 {
		err = a.pool.QueryRowContext(
			ctx,
			`SELECT u.id FROM users u JOIN freelancer_profiles f ON f.user_id = u.id WHERE u.id = ? AND u.role = 'Freelancer'`,
			in.FreelancerID,
		).Scan(&id)
	} else if strings.TrimSpace(in.Email) != "" {
		addr, parseErr := mail.ParseAddress(strings.TrimSpace(in.Email))
		if parseErr != nil {
			fail(c, 400, "Format email tidak valid.")
			return
		}
		id, err = a.q.Freelancer(ctx, strings.ToLower(addr.Address))
	} else {
		fail(c, 400, "Pilih freelancer atau masukkan email yang valid.")
		return
	}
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
	ctx := c.Request.Context()
	base := project(c)
	p := workspaceProject{
		ID:         base.ID,
		Name:       base.Name,
		Clauses:    make([]workspaceClause, 0),
		Milestones: make([]workspaceMilestone, 0),
		Events:     make([]workspaceEvent, 0),
		OfferItems: make([]workspaceOfferItem, 0),
	}
	err := a.pool.QueryRowContext(
		ctx,
		`SELECT category, scope, budget, deadline, revision_quota, revisions_used,
		        agreement_version, approved_addon_value, offer_version, offer_status, created_at
		 FROM projects
		 WHERE id = ?`,
		base.ID,
	).Scan(
		&p.Category, &p.Scope, &p.Budget, &p.Deadline, &p.RevisionQuota, &p.RevisionsUsed,
		&p.AgreementVersion, &p.ApprovedAddonValue, &p.OfferVersion, &p.OfferStatus, &p.CreatedAt,
	)
	if failed(c, err) || failed(c, a.hydrateWorkspaceProject(ctx, &p)) {
		return
	}

	var selectedOfferTotal uint32
	for _, item := range p.OfferItems {
		if item.Selected {
			selectedOfferTotal += item.Price
		}
	}

	m := maroto.New()
	m.AddRows(
		text.NewRow(14, fmt.Sprintf("TrustBridge | Ringkasan Kesepakatan & Penawaran (%s)", p.AgreementVersion)),
		text.NewRow(10, fmt.Sprintf("Proyek #%d - %s", p.ID, p.Name)),
		text.NewRow(8, fmt.Sprintf("Kategori: %s | Tenggat: %s", p.Category, p.Deadline)),
		text.NewRow(8, fmt.Sprintf("Klien: %s | Freelancer: %s", p.ClientName, p.FreelancerLabel)),
		text.NewRow(8, fmt.Sprintf("Revisi terpakai: %d/%d", p.RevisionsUsed, p.RevisionQuota)),
		text.NewRow(8, fmt.Sprintf("Nilai awal: %s | Tambahan disetujui: %s | Total disetujui: %s",
			formatRupiahSimple(p.Budget),
			formatRupiahSimple(p.ApprovedAddonValue),
			formatRupiahSimple(p.Budget+p.ApprovedAddonValue),
		)),
		text.NewRow(10, fmt.Sprintf("Penawaran tambahan (v%d) - Status: %s", p.OfferVersion, p.OfferStatus)),
	)

	if len(p.OfferItems) == 0 {
		m.AddRows(text.NewRow(8, "- Belum ada item penawaran tambahan."))
	} else {
		for _, item := range p.OfferItems {
			mark := "[ ]"
			if item.Selected {
				mark = "[x]"
			}
			line := fmt.Sprintf("%s %s (%s) - %s", mark, item.Label, item.ClauseRef, formatRupiahSimple(item.Price))
			m.AddRows(text.NewRow(8, line))
		}
		m.AddRows(text.NewRow(8, fmt.Sprintf("Total tambahan terpilih: %s", formatRupiahSimple(selectedOfferTotal))))
	}

	m.AddRows(text.NewRow(10, "Ringkasan Milestone"))
	if len(p.Milestones) == 0 {
		m.AddRows(text.NewRow(8, "- Belum ada milestone."))
	} else {
		for _, ms := range p.Milestones {
			m.AddRows(text.NewRow(8, fmt.Sprintf("- %s | %s | %s", ms.Title, formatRupiahSimple(ms.Amount), ms.Status)))
		}
	}

	m.AddRows(text.NewRow(10, fmt.Sprintf("Diunduh oleh %s (%s). Simulasi escrow TrustBridge, bukan transaksi riil.", user(c).Name, user(c).Role)))

	doc, err := m.Generate()
	if failed(c, err) {
		return
	}
	disposition := "attachment"
	if strings.EqualFold(c.Query("disposition"), "inline") {
		disposition = "inline"
	}
	c.Header("Content-Disposition", fmt.Sprintf(`%s; filename="trustbridge-project-%d.pdf"`, disposition, p.ID))
	c.Header("X-Content-Type-Options", "nosniff")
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
