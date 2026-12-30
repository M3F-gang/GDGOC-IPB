package main

import (
	"fmt"
	"strconv"
	"strings"
	"unicode/utf8"

	"github.com/gin-gonic/gin"
)

type workspaceOfferItem struct {
	ID        int64  `json:"id"`
	Label     string `json:"label"`
	ClauseRef string `json:"clause_ref"`
	Reason    string `json:"reason"`
	Price     uint32 `json:"price"`
	Selected  bool   `json:"selected"`
}

func (a api) createOfferItem(c *gin.Context) {
	var in struct {
		Label     string `json:"label" binding:"required"`
		ClauseRef string `json:"clause_ref"`
		Reason    string `json:"reason"`
		Price     uint32 `json:"price" binding:"required"`
	}
	if !bind(c, &in) {
		return
	}
	label := strings.TrimSpace(in.Label)
	clauseRef := strings.TrimSpace(in.ClauseRef)
	if clauseRef == "" {
		clauseRef = "Klausul 1"
	}
	reason := strings.TrimSpace(in.Reason)
	if label == "" || utf8.RuneCountInString(label) > 160 {
		fail(c, 400, "Isi nama fitur tambahan (1 sampai 160 karakter).")
		return
	}
	if utf8.RuneCountInString(clauseRef) > 40 {
		fail(c, 400, "Rujukan klausul maksimal 40 karakter.")
		return
	}
	if utf8.RuneCountInString(reason) > 500 {
		fail(c, 400, "Alasan maksimal 500 karakter.")
		return
	}
	if in.Price == 0 {
		fail(c, 400, "Harga fitur tambahan harus lebih dari Rp0.")
		return
	}

	ctx := c.Request.Context()
	p := project(c)
	u := user(c)

	tx, err := a.pool.BeginTx(ctx, nil)
	if failed(c, err) {
		return
	}
	defer tx.Rollback()

	var offerVersion uint32
	var offerStatus, agreementVersion string
	err = tx.QueryRowContext(
		ctx,
		`SELECT offer_version, offer_status, agreement_version FROM projects WHERE id = $1 FOR UPDATE`,
		p.ID,
	).Scan(&offerVersion, &offerStatus, &agreementVersion)
	if failed(c, err) {
		return
	}

	nextVersion := offerVersion
	if offerStatus != "Belum ada penawaran" && offerStatus != "Menunggu persetujuan Anda" {
		nextVersion = offerVersion + 1
	}

	var id int64
	err = tx.QueryRowContext(
		ctx,
		`INSERT INTO project_offer_items (project_id, label, clause_ref, reason, price, selected, created_by)
		 VALUES ($1, $2, $3, $4, $5, TRUE, $6) RETURNING id`,
		p.ID, label, clauseRef, reason, in.Price, u.ID,
	).Scan(&id)
	if failed(c, err) {
		return
	}

	if _, err = tx.ExecContext(
		ctx,
		`UPDATE projects SET offer_version = $1, offer_status = 'Menunggu persetujuan Anda' WHERE id = $2`,
		nextVersion, p.ID,
	); failed(c, err) {
		return
	}

	action := fmt.Sprintf("Mengajukan fitur tambahan \"%s\" (%s).", label, formatRupiahSimple(in.Price))
	if _, err = tx.ExecContext(
		ctx,
		`INSERT INTO project_events (project_id, version, actor, action) VALUES ($1, $2, 'Freelancer', $3)`,
		p.ID, agreementVersion, action,
	); failed(c, err) {
		return
	}

	if failed(c, tx.Commit()) {
		return
	}
	c.JSON(201, workspaceOfferItem{
		ID:        id,
		Label:     label,
		ClauseRef: clauseRef,
		Reason:    reason,
		Price:     in.Price,
		Selected:  true,
	})
}

func (a api) deleteOfferItem(c *gin.Context) {
	itemID, err := strconv.ParseInt(c.Param("offerId"), 10, 64)
	if err != nil || itemID <= 0 {
		fail(c, 400, "ID penawaran tidak valid.")
		return
	}
	ctx := c.Request.Context()
	p := project(c)

	tx, err := a.pool.BeginTx(ctx, nil)
	if failed(c, err) {
		return
	}
	defer tx.Rollback()

	var offerStatus string
	if err = tx.QueryRowContext(ctx, `SELECT offer_status FROM projects WHERE id = $1 FOR UPDATE`, p.ID).Scan(&offerStatus); failed(c, err) {
		return
	}
	if offerStatus != "Menunggu persetujuan Anda" && offerStatus != "Belum ada penawaran" {
		fail(c, 409, "Penawaran yang sudah diputuskan tidak dapat diubah.")
		return
	}

	res, err := tx.ExecContext(ctx, `DELETE FROM project_offer_items WHERE id = $1 AND project_id = $2`, itemID, p.ID)
	if failed(c, err) {
		return
	}
	affected, _ := res.RowsAffected()
	if affected == 0 {
		fail(c, 404, "Item penawaran tidak ditemukan.")
		return
	}

	var remaining int
	if err = tx.QueryRowContext(ctx, `SELECT COUNT(*) FROM project_offer_items WHERE project_id = $1`, p.ID).Scan(&remaining); failed(c, err) {
		return
	}
	if remaining == 0 {
		if _, err = tx.ExecContext(ctx, `UPDATE projects SET offer_status = 'Belum ada penawaran' WHERE id = $1`, p.ID); failed(c, err) {
			return
		}
	}

	if failed(c, tx.Commit()) {
		return
	}
	c.Status(204)
}

func (a api) toggleOfferSelection(c *gin.Context) {
	itemID, err := strconv.ParseInt(c.Param("offerId"), 10, 64)
	if err != nil || itemID <= 0 {
		fail(c, 400, "ID penawaran tidak valid.")
		return
	}
	var in struct {
		Selected *bool `json:"selected" binding:"required"`
	}
	if !bind(c, &in) {
		return
	}
	ctx := c.Request.Context()
	p := project(c)

	tx, err := a.pool.BeginTx(ctx, nil)
	if failed(c, err) {
		return
	}
	defer tx.Rollback()

	var offerStatus string
	if err = tx.QueryRowContext(ctx, `SELECT offer_status FROM projects WHERE id = $1 FOR UPDATE`, p.ID).Scan(&offerStatus); failed(c, err) {
		return
	}
	if offerStatus != "Menunggu persetujuan Anda" {
		fail(c, 409, "Pilihan fitur tidak dapat diubah karena penawaran sudah diputuskan.")
		return
	}

	sel := 0
	if *in.Selected {
		sel = 1
	}
	res, err := tx.ExecContext(
		ctx,
		`UPDATE project_offer_items SET selected = $1 WHERE id = $2 AND project_id = $3`,
		sel, itemID, p.ID,
	)
	if failed(c, err) {
		return
	}
	affected, _ := res.RowsAffected()
	if affected == 0 {
		fail(c, 404, "Item penawaran tidak ditemukan.")
		return
	}
	if failed(c, tx.Commit()) {
		return
	}
	c.JSON(200, gin.H{"id": itemID, "selected": *in.Selected})
}

func (a api) approveOffer(c *gin.Context) {
	ctx := c.Request.Context()
	p := project(c)

	tx, err := a.pool.BeginTx(ctx, nil)
	if failed(c, err) {
		return
	}
	defer tx.Rollback()

	var offerVersion, prevApproved uint32
	var offerStatus, deadline string
	err = tx.QueryRowContext(
		ctx,
		`SELECT offer_version, offer_status, approved_addon_value, deadline FROM projects WHERE id = $1 FOR UPDATE`,
		p.ID,
	).Scan(&offerVersion, &offerStatus, &prevApproved, &deadline)
	if failed(c, err) {
		return
	}
	if offerStatus != "Menunggu persetujuan Anda" {
		fail(c, 409, "Tidak ada penawaran aktif yang menunggu persetujuan.")
		return
	}

	rows, err := tx.QueryContext(
		ctx,
		`SELECT label, price, selected FROM project_offer_items WHERE project_id = $1 ORDER BY id ASC`,
		p.ID,
	)
	if failed(c, err) {
		return
	}
	defer rows.Close()

	var totalCount, selectedCount int
	var selectedTotal uint32
	chosenLabels := make([]string, 0)
	for rows.Next() {
		var label string
		var price uint32
		var selected bool
		if failed(c, rows.Scan(&label, &price, &selected)) {
			return
		}
		totalCount++
		if selected {
			selectedCount++
			selectedTotal += price
			chosenLabels = append(chosenLabels, label)
		}
	}
	if failed(c, rows.Err()) {
		return
	}
	rows.Close()
	if selectedCount == 0 {
		fail(c, 400, "Pilih minimal satu fitur tambahan, atau tekan Tolak.")
		return
	}

	nextStatus := "Disetujui sebagian"
	if selectedCount == totalCount {
		nextStatus = "Disetujui semua"
	}
	nextOfferVersion := offerVersion + 1
	nextAgreement := fmt.Sprintf("v1.%d", offerVersion)

	if _, err = tx.ExecContext(
		ctx,
		`UPDATE projects
		 SET offer_version = $1, offer_status = $2, approved_addon_value = $3, agreement_version = $4
		 WHERE id = $5`,
		nextOfferVersion, nextStatus, selectedTotal, nextAgreement, p.ID,
	); failed(c, err) {
		return
	}

	if selectedTotal > prevApproved {
		delta := selectedTotal - prevApproved
		deliverable := strings.Join(chosenLabels, ", ")
		if utf8.RuneCountInString(deliverable) > 480 {
			deliverable = string([]rune(deliverable)[:480])
		}
		if _, err = tx.ExecContext(
			ctx,
			`INSERT INTO project_milestones (project_id, title, deliverable, criteria, amount, due_date, status)
			 VALUES ($1, $2, $3, 'Sesuai rincian penawaran tambahan yang disetujui.', $4, $5, 'Menunggu pendanaan')`,
			p.ID, fmt.Sprintf("Pekerjaan Tambahan (%s)", nextAgreement), deliverable, delta, deadline,
		); failed(c, err) {
			return
		}
	}

	action := fmt.Sprintf(
		"Menyetujui penawaran tambahan (%s) sebesar %s.",
		strings.Join(chosenLabels, ", "),
		formatRupiahSimple(selectedTotal),
	)
	if utf8.RuneCountInString(action) > 580 {
		action = string([]rune(action)[:580])
	}
	if _, err = tx.ExecContext(
		ctx,
		`INSERT INTO project_events (project_id, version, actor, action) VALUES ($1, $2, 'Klien', $3)`,
		p.ID, nextAgreement, action,
	); failed(c, err) {
		return
	}

	if failed(c, tx.Commit()) {
		return
	}
	c.JSON(200, gin.H{
		"offer_version":        nextOfferVersion,
		"offer_status":         nextStatus,
		"approved_addon_value": selectedTotal,
		"agreement_version":    nextAgreement,
	})
}

func (a api) rejectOffer(c *gin.Context) {
	ctx := c.Request.Context()
	p := project(c)

	tx, err := a.pool.BeginTx(ctx, nil)
	if failed(c, err) {
		return
	}
	defer tx.Rollback()

	var offerStatus, agreementVersion string
	if err = tx.QueryRowContext(
		ctx,
		`SELECT offer_status, agreement_version FROM projects WHERE id = $1 FOR UPDATE`,
		p.ID,
	).Scan(&offerStatus, &agreementVersion); failed(c, err) {
		return
	}
	if offerStatus != "Menunggu persetujuan Anda" {
		fail(c, 409, "Tidak ada penawaran aktif yang menunggu persetujuan.")
		return
	}

	if _, err = tx.ExecContext(ctx, `UPDATE projects SET offer_status = 'Ditolak' WHERE id = $1`, p.ID); failed(c, err) {
		return
	}
	if _, err = tx.ExecContext(
		ctx,
		`INSERT INTO project_events (project_id, version, actor, action)
		 VALUES ($1, $2, 'Klien', 'Menolak draf penawaran tambahan. Nilai proyek tetap sesuai kesepakatan sebelumnya.')`,
		p.ID, agreementVersion,
	); failed(c, err) {
		return
	}
	if failed(c, tx.Commit()) {
		return
	}
	c.JSON(200, gin.H{"offer_status": "Ditolak"})
}
