package main

import (
	"database/sql"
	"errors"
	"fmt"
	"strconv"
	"strings"
	"unicode/utf8"

	"github.com/gin-gonic/gin"
)

const maxProjectBudget = 500_000_000

func bumpAgreementVersion(current string) string {
	trimmed := strings.TrimPrefix(strings.TrimSpace(current), "v")
	parts := strings.SplitN(trimmed, ".", 2)
	if len(parts) == 2 {
		major, err1 := strconv.Atoi(parts[0])
		minor, err2 := strconv.Atoi(parts[1])
		if err1 == nil && err2 == nil && major >= 1 && minor >= 0 {
			return fmt.Sprintf("v%d.%d", major, minor+1)
		}
	}
	return "v1.1"
}

func (a api) updateAgreement(c *gin.Context) {
	var in struct {
		Category      *string `json:"category"`
		Scope         *string `json:"scope"`
		Budget        *uint32 `json:"budget"`
		Deadline      *string `json:"deadline"`
		RevisionQuota *uint32 `json:"revision_quota"`
	}
	if !bind(c, &in) {
		return
	}
	if in.Category == nil && in.Scope == nil && in.Budget == nil && in.Deadline == nil && in.RevisionQuota == nil {
		fail(c, 400, "Tidak ada perubahan kesepakatan yang dikirim.")
		return
	}

	ctx := c.Request.Context()
	tx, err := a.pool.BeginTx(ctx, nil)
	if failed(c, err) {
		return
	}
	defer tx.Rollback()

	var category, scope, deadline, version string
	var budget, revisionQuota, revisionsUsed uint32
	err = tx.QueryRowContext(
		ctx,
		`SELECT category, scope, budget, deadline, revision_quota, revisions_used, agreement_version
		 FROM projects WHERE id = $1 FOR UPDATE`,
		project(c).ID,
	).Scan(&category, &scope, &budget, &deadline, &revisionQuota, &revisionsUsed, &version)
	if errors.Is(err, sql.ErrNoRows) {
		fail(c, 404, "Proyek tidak ditemukan.")
		return
	}
	if failed(c, err) {
		return
	}

	var changes []string
	if in.Category != nil {
		next := normalizeCategory(*in.Category)
		if next != category {
			category = next
			changes = append(changes, "kategori")
		}
	}
	if in.Scope != nil {
		next := strings.TrimSpace(*in.Scope)
		if next == "" || utf8.RuneCountInString(next) > 2000 {
			fail(c, 400, "Ruang lingkup harus 1 sampai 2.000 karakter.")
			return
		}
		if next != scope {
			scope = next
			changes = append(changes, "ruang lingkup")
		}
	}
	if in.Budget != nil {
		if *in.Budget > maxProjectBudget {
			fail(c, 400, "Anggaran proyek melebihi batas maksimum.")
			return
		}
		if *in.Budget != budget {
			budget = *in.Budget
			changes = append(changes, "anggaran ("+formatRupiahSimple(budget)+")")
		}
	}
	if in.Deadline != nil {
		next := strings.TrimSpace(*in.Deadline)
		if next == "" || utf8.RuneCountInString(next) > 60 {
			fail(c, 400, "Tenggat harus 1 sampai 60 karakter.")
			return
		}
		if next != deadline {
			deadline = next
			changes = append(changes, "tenggat")
		}
	}
	if in.RevisionQuota != nil {
		if *in.RevisionQuota > 20 {
			fail(c, 400, "Jatah revisi maksimal 20 kali.")
			return
		}
		if *in.RevisionQuota < revisionsUsed {
			fail(c, 409, "Jatah revisi tidak boleh lebih kecil dari revisi yang sudah dipakai.")
			return
		}
		if *in.RevisionQuota != revisionQuota {
			revisionQuota = *in.RevisionQuota
			changes = append(changes, fmt.Sprintf("jatah revisi (%d)", revisionQuota))
		}
	}

	if len(changes) == 0 {
		fail(c, 400, "Tidak ada perubahan nilai kesepakatan.")
		return
	}

	nextVersion := bumpAgreementVersion(version)
	if _, err = tx.ExecContext(
		ctx,
		`UPDATE projects
		 SET category = $1, scope = $2, budget = $3, deadline = $4, revision_quota = $5, agreement_version = $6
		 WHERE id = $7`,
		category, scope, budget, deadline, revisionQuota, nextVersion, project(c).ID,
	); failed(c, err) {
		return
	}

	action := fmt.Sprintf("Memperbarui kesepakatan (%s) ke %s.", strings.Join(changes, ", "), nextVersion)
	if _, err = tx.ExecContext(
		ctx,
		`INSERT INTO project_events (project_id, version, actor, action) VALUES ($1, $2, 'Klien', $3)`,
		project(c).ID, nextVersion, action,
	); failed(c, err) {
		return
	}
	if failed(c, tx.Commit()) {
		return
	}

	c.JSON(200, gin.H{
		"id":                project(c).ID,
		"category":          category,
		"scope":             scope,
		"budget":            budget,
		"deadline":          deadline,
		"revision_quota":    revisionQuota,
		"agreement_version": nextVersion,
	})
}

func (a api) createMilestone(c *gin.Context) {
	var in struct {
		Title       string `json:"title" binding:"required"`
		Deliverable string `json:"deliverable"`
		Criteria    string `json:"criteria"`
		Amount      uint32 `json:"amount"`
		DueDate     string `json:"due_date"`
	}
	if !bind(c, &in) {
		return
	}
	title := strings.TrimSpace(in.Title)
	deliverable := strings.TrimSpace(in.Deliverable)
	criteria := strings.TrimSpace(in.Criteria)
	dueDate := strings.TrimSpace(in.DueDate)
	if title == "" || utf8.RuneCountInString(title) > 160 {
		fail(c, 400, "Judul milestone harus 1 sampai 160 karakter.")
		return
	}
	if utf8.RuneCountInString(deliverable) > 500 || utf8.RuneCountInString(criteria) > 500 {
		fail(c, 400, "Deskripsi hasil atau kriteria maksimal 500 karakter.")
		return
	}
	if in.Amount > maxProjectBudget {
		fail(c, 400, "Nominal milestone melebihi batas maksimum.")
		return
	}
	if dueDate == "" {
		dueDate = "Menyesuaikan"
	} else if utf8.RuneCountInString(dueDate) > 60 {
		fail(c, 400, "Tenggat milestone maksimal 60 karakter.")
		return
	}

	ctx := c.Request.Context()
	tx, err := a.pool.BeginTx(ctx, nil)
	if failed(c, err) {
		return
	}
	defer tx.Rollback()

	var version string
	if err = tx.QueryRowContext(
		ctx,
		`SELECT agreement_version FROM projects WHERE id = $1 FOR UPDATE`,
		project(c).ID,
	).Scan(&version); failed(c, err) {
		return
	}

	var msID int64
	err = tx.QueryRowContext(
		ctx,
		`INSERT INTO project_milestones (project_id, title, deliverable, criteria, amount, due_date, status)
		 VALUES ($1, $2, $3, $4, $5, $6, 'Menunggu pendanaan') RETURNING id`,
		project(c).ID, title, deliverable, criteria, in.Amount, dueDate,
	).Scan(&msID)
	if failed(c, err) {
		return
	}
	action := fmt.Sprintf("Menambahkan milestone %s (%s).", title, formatRupiahSimple(in.Amount))
	if _, err = tx.ExecContext(
		ctx,
		`INSERT INTO project_events (project_id, version, actor, action) VALUES ($1, $2, 'Klien', $3)`,
		project(c).ID, version, action,
	); failed(c, err) {
		return
	}
	if failed(c, tx.Commit()) {
		return
	}

	c.JSON(201, workspaceMilestone{
		ID:          msID,
		Title:       title,
		Deliverable: deliverable,
		Criteria:    criteria,
		Amount:      in.Amount,
		DueDate:     dueDate,
		Status:      "Menunggu pendanaan",
	})
}

func (a api) updateMilestone(c *gin.Context) {
	var in struct {
		Title       *string `json:"title"`
		Deliverable *string `json:"deliverable"`
		Criteria    *string `json:"criteria"`
		Amount      *uint32 `json:"amount"`
		DueDate     *string `json:"due_date"`
	}
	if !bind(c, &in) {
		return
	}
	if in.Title == nil && in.Deliverable == nil && in.Criteria == nil && in.Amount == nil && in.DueDate == nil {
		fail(c, 400, "Tidak ada perubahan milestone yang dikirim.")
		return
	}

	ctx := c.Request.Context()
	tx, err := a.pool.BeginTx(ctx, nil)
	if failed(c, err) {
		return
	}
	defer tx.Rollback()

	msID, err := strconv.ParseInt(c.Param("milestoneId"), 10, 64)
	if err != nil || msID <= 0 {
		fail(c, 400, "ID milestone tidak valid.")
		return
	}

	var cur workspaceMilestone
	var version string
	err = tx.QueryRowContext(
		ctx,
		`SELECT m.id, m.title, m.deliverable, m.criteria, m.amount, m.due_date, m.status, p.agreement_version
		 FROM project_milestones m
		 JOIN projects p ON p.id = m.project_id
		 WHERE m.id = $1 AND m.project_id = $2 AND NOT EXISTS (SELECT 1 FROM milestone_escrows e WHERE e.milestone_id=m.id) FOR UPDATE`,
		msID, project(c).ID,
	).Scan(&cur.ID, &cur.Title, &cur.Deliverable, &cur.Criteria, &cur.Amount, &cur.DueDate, &cur.Status, &version)
	if errors.Is(err, sql.ErrNoRows) {
		fail(c, 404, "Milestone tidak ditemukan.")
		return
	}
	if failed(c, err) {
		return
	}

	if cur.Status != "Menunggu pendanaan" {
		fail(c, 409, "Milestone yang didanai tidak dapat diubah.")
		return
	}
	if in.Title != nil {
		next := strings.TrimSpace(*in.Title)
		if next == "" || utf8.RuneCountInString(next) > 160 {
			fail(c, 400, "Judul milestone harus 1 sampai 160 karakter.")
			return
		}
		cur.Title = next
	}
	if in.Deliverable != nil {
		next := strings.TrimSpace(*in.Deliverable)
		if utf8.RuneCountInString(next) > 500 {
			fail(c, 400, "Deskripsi hasil maksimal 500 karakter.")
			return
		}
		cur.Deliverable = next
	}
	if in.Criteria != nil {
		next := strings.TrimSpace(*in.Criteria)
		if utf8.RuneCountInString(next) > 500 {
			fail(c, 400, "Kriteria penerimaan maksimal 500 karakter.")
			return
		}
		cur.Criteria = next
	}
	if in.DueDate != nil {
		next := strings.TrimSpace(*in.DueDate)
		if next == "" || utf8.RuneCountInString(next) > 60 {
			fail(c, 400, "Tenggat milestone harus 1 sampai 60 karakter.")
			return
		}
		cur.DueDate = next
	}
	if in.Amount != nil && *in.Amount != cur.Amount {
		if cur.Status != "Menunggu pendanaan" {
			fail(c, 409, "Nominal milestone hanya dapat diubah sebelum didanai.")
			return
		}
		if *in.Amount > maxProjectBudget {
			fail(c, 400, "Nominal milestone melebihi batas maksimum.")
			return
		}
		cur.Amount = *in.Amount
	}

	if _, err = tx.ExecContext(
		ctx,
		`UPDATE project_milestones
		 SET title = $1, deliverable = $2, criteria = $3, amount = $4, due_date = $5
		 WHERE id = $6 AND project_id = $7`,
		cur.Title, cur.Deliverable, cur.Criteria, cur.Amount, cur.DueDate, msID, project(c).ID,
	); failed(c, err) {
		return
	}
	action := fmt.Sprintf("Memperbarui milestone %s (%s).", cur.Title, formatRupiahSimple(cur.Amount))
	if _, err = tx.ExecContext(
		ctx,
		`INSERT INTO project_events (project_id, version, actor, action) VALUES ($1, $2, 'Klien', $3)`,
		project(c).ID, version, action,
	); failed(c, err) {
		return
	}
	if failed(c, tx.Commit()) {
		return
	}

	c.JSON(200, cur)
}

func (a api) deleteMilestone(c *gin.Context) {
	ctx := c.Request.Context()
	tx, err := a.pool.BeginTx(ctx, nil)
	if failed(c, err) {
		return
	}
	defer tx.Rollback()

	msID, title, status, _, version, ok := a.loadMilestoneForUpdate(c, tx)
	if !ok {
		return
	}
	if status != "Menunggu pendanaan" {
		fail(c, 409, "Milestone yang sudah didanai atau berjalan tidak dapat dihapus.")
		return
	}
	if _, err = tx.ExecContext(
		ctx,
		`DELETE FROM project_milestones WHERE id = $1 AND project_id = $2`,
		msID, project(c).ID,
	); failed(c, err) {
		return
	}
	action := fmt.Sprintf("Menghapus milestone %s.", title)
	if _, err = tx.ExecContext(
		ctx,
		`INSERT INTO project_events (project_id, version, actor, action) VALUES ($1, $2, 'Klien', $3)`,
		project(c).ID, version, action,
	); failed(c, err) {
		return
	}
	if failed(c, tx.Commit()) {
		return
	}
	c.JSON(200, gin.H{"deleted": msID})
}
