package main

import (
	"database/sql"
	"encoding/json"
	"errors"
	"fmt"
	"math"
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
	if err = activeAgreementForProject(ctx, tx, p.ID); errors.Is(err, errAgreementPending) {
		fail(c, 409, "Setujui kesepakatan sebelum membuat penawaran.")
		return
	} else if failed(c, err) {
		return
	}
	var assigned bool
	if failed(c, tx.QueryRowContext(ctx, `SELECT EXISTS(SELECT 1 FROM project_milestones WHERE project_id=$1 AND assigned_freelancer_id=$2)`, p.ID, u.ID).Scan(&assigned)) {
		return
	}
	if !assigned {
		fail(c, 403, "Hanya freelancer yang ditugaskan dapat membuat penawaran.")
		return
	}

	nextVersion := offerVersion
	if offerStatus != "Belum ada penawaran" && offerStatus != "Menunggu persetujuan Anda" {
		nextVersion = offerVersion + 1
	}
	var creator sql.NullInt64
	if failed(c, tx.QueryRowContext(ctx, `SELECT MIN(created_by) FROM project_offer_items WHERE project_id=$1 AND batch_version=$2`, p.ID, nextVersion).Scan(&creator)) {
		return
	}
	if creator.Valid && creator.Int64 != u.ID {
		fail(c, 409, "Selesaikan penawaran freelancer lain terlebih dahulu.")
		return
	}

	var id int64
	err = tx.QueryRowContext(
		ctx,
		`INSERT INTO project_offer_items (project_id, label, clause_ref, reason, price, selected, created_by, batch_version)
		 VALUES ($1, $2, $3, $4, $5, TRUE, $6, $7) RETURNING id`,
		p.ID, label, clauseRef, reason, in.Price, u.ID, nextVersion,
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
	var offerVersion uint32
	if err = tx.QueryRowContext(ctx, `SELECT offer_status, offer_version FROM projects WHERE id = $1 FOR UPDATE`, p.ID).Scan(&offerStatus, &offerVersion); failed(c, err) {
		return
	}
	if offerStatus != "Menunggu persetujuan Anda" && offerStatus != "Belum ada penawaran" {
		fail(c, 409, "Penawaran yang sudah diputuskan tidak dapat diubah.")
		return
	}

	res, err := tx.ExecContext(ctx, `DELETE FROM project_offer_items WHERE id = $1 AND project_id = $2 AND batch_version = $3 AND created_by = $4`, itemID, p.ID, offerVersion, user(c).ID)
	if failed(c, err) {
		return
	}
	affected, _ := res.RowsAffected()
	if affected == 0 {
		fail(c, 404, "Item penawaran tidak ditemukan.")
		return
	}

	var remaining int
	if err = tx.QueryRowContext(ctx, `SELECT COUNT(*) FROM project_offer_items WHERE project_id = $1 AND batch_version = $2`, p.ID, offerVersion).Scan(&remaining); failed(c, err) {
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
	var offerVersion uint32
	if err = tx.QueryRowContext(ctx, `SELECT offer_status, offer_version FROM projects WHERE id = $1 FOR UPDATE`, p.ID).Scan(&offerStatus, &offerVersion); failed(c, err) {
		return
	}
	if offerStatus != "Menunggu persetujuan Anda" {
		fail(c, 409, "Pilihan fitur tidak dapat diubah karena penawaran sudah diputuskan.")
		return
	}

	res, err := tx.ExecContext(
		ctx,
		`UPDATE project_offer_items SET selected = $1 WHERE id = $2 AND project_id = $3 AND batch_version = $4`,
		*in.Selected, itemID, p.ID, offerVersion,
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
	if err = activeAgreementForProject(ctx, tx, p.ID); errors.Is(err, errAgreementPending) {
		fail(c, 409, "Setujui kesepakatan sebelum memutuskan penawaran.")
		return
	} else if failed(c, err) {
		return
	}

	rows, err := tx.QueryContext(
		ctx,
		`SELECT id, label, clause_ref, reason, price, selected, created_by FROM project_offer_items WHERE project_id = $1 AND batch_version = $2 ORDER BY id ASC`,
		p.ID, offerVersion,
	)
	if failed(c, err) {
		return
	}
	defer rows.Close()

	var totalCount, selectedCount int
	var selectedTotal uint64
	var freelancerID int64
	items := []workspaceOfferItem{}
	chosenLabels := make([]string, 0)
	for rows.Next() {
		var item workspaceOfferItem
		var creator int64
		if failed(c, rows.Scan(&item.ID, &item.Label, &item.ClauseRef, &item.Reason, &item.Price, &item.Selected, &creator)) {
			return
		}
		if freelancerID == 0 {
			freelancerID = creator
		} else if freelancerID != creator {
			fail(c, 409, "Penawaran memiliki lebih dari satu penanggung jawab.")
			return
		}
		items = append(items, item)
		totalCount++
		if item.Selected {
			selectedCount++
			selectedTotal += uint64(item.Price)
			chosenLabels = append(chosenLabels, item.Label)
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
	if uint64(prevApproved)+selectedTotal > math.MaxUint32 {
		fail(c, 400, "Total penawaran melebihi batas sistem.")
		return
	}
	itemsJSON, err := json.Marshal(items)
	if failed(c, err) {
		return
	}

	nextStatus := "Disetujui sebagian"
	if selectedCount == totalCount {
		nextStatus = "Disetujui semua"
	}
	nextOfferVersion := offerVersion
	nextAgreement := fmt.Sprintf("v1.%d", offerVersion)

	if _, err = tx.ExecContext(
		ctx,
		`UPDATE projects
		 SET offer_version = $1, offer_status = $2, approved_addon_value = $3, agreement_version = $4
		 WHERE id = $5`,
		nextOfferVersion, nextStatus, uint32(uint64(prevApproved)+selectedTotal), nextAgreement, p.ID,
	); failed(c, err) {
		return
	}
	if _, err = tx.ExecContext(ctx, `UPDATE project_agreements SET state='superseded' WHERE project_id=$1 AND state IN ('pending','active')`, p.ID); failed(c, err) {
		return
	}

	if selectedTotal > 0 {
		delta := uint32(selectedTotal)
		deliverable := strings.Join(chosenLabels, ", ")
		if utf8.RuneCountInString(deliverable) > 480 {
			deliverable = string([]rune(deliverable)[:480])
		}
		if _, err = tx.ExecContext(
			ctx,
			`INSERT INTO project_milestones (project_id, title, deliverable, criteria, amount, due_date, status, assigned_freelancer_id)
			 VALUES ($1, $2, $3, 'Sesuai rincian penawaran tambahan yang disetujui.', $4, $5, 'Menunggu pendanaan', $6)`,
			p.ID, fmt.Sprintf("Pekerjaan Tambahan (%s)", nextAgreement), deliverable, delta, deadline, freelancerID,
		); failed(c, err) {
			return
		}
	}

	action := fmt.Sprintf(
		"Menyetujui penawaran tambahan (%s) sebesar %s.",
		strings.Join(chosenLabels, ", "),
		formatRupiahSimple(uint32(selectedTotal)),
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
	if _, err = tx.ExecContext(ctx, `INSERT INTO project_offer_decisions(project_id,batch_version,freelancer_id,decided_by,status,total,items) VALUES($1,$2,$3,$4,$5,$6,$7)`, p.ID, offerVersion, freelancerID, user(c).ID, nextStatus, selectedTotal, string(itemsJSON)); failed(c, err) {
		return
	}

	if failed(c, tx.Commit()) {
		return
	}
	c.JSON(200, gin.H{
		"offer_version":        nextOfferVersion,
		"offer_status":         nextStatus,
		"approved_addon_value": uint32(uint64(prevApproved) + selectedTotal),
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
	var offerVersion uint32
	if err = tx.QueryRowContext(
		ctx,
		`SELECT offer_status, agreement_version, offer_version FROM projects WHERE id = $1 FOR UPDATE`,
		p.ID,
	).Scan(&offerStatus, &agreementVersion, &offerVersion); failed(c, err) {
		return
	}
	if offerStatus != "Menunggu persetujuan Anda" {
		fail(c, 409, "Tidak ada penawaran aktif yang menunggu persetujuan.")
		return
	}
	rows, err := tx.QueryContext(ctx, `SELECT id,label,clause_ref,reason,price,selected,created_by FROM project_offer_items WHERE project_id=$1 AND batch_version=$2 ORDER BY id`, p.ID, offerVersion)
	if failed(c, err) {
		return
	}
	items := []workspaceOfferItem{}
	var freelancerID int64
	for rows.Next() {
		var item workspaceOfferItem
		var creator int64
		if err = rows.Scan(&item.ID, &item.Label, &item.ClauseRef, &item.Reason, &item.Price, &item.Selected, &creator); err != nil {
			break
		}
		if freelancerID == 0 {
			freelancerID = creator
		} else if freelancerID != creator {
			err = errors.New("penawaran memiliki beberapa penanggung jawab")
			break
		}
		items = append(items, item)
	}
	if err == nil {
		err = rows.Err()
	}
	rows.Close()
	if failed(c, err) {
		return
	}
	if freelancerID == 0 {
		fail(c, 409, "Penawaran kosong.")
		return
	}
	itemsJSON, err := json.Marshal(items)
	if failed(c, err) {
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
	if _, err = tx.ExecContext(ctx, `INSERT INTO project_offer_decisions(project_id,batch_version,freelancer_id,decided_by,status,total,items) VALUES($1,$2,$3,$4,$5,0,$6)`, p.ID, offerVersion, freelancerID, user(c).ID, "Ditolak", string(itemsJSON)); failed(c, err) {
		return
	}
	if failed(c, tx.Commit()) {
		return
	}
	c.JSON(200, gin.H{"offer_status": "Ditolak"})
}

func (a api) offerHistory(c *gin.Context) {
	rows, err := a.pool.QueryContext(c.Request.Context(), `SELECT batch_version,freelancer_id,decided_by,status,total,items,decided_at FROM project_offer_decisions WHERE project_id=$1 ORDER BY batch_version DESC`, project(c).ID)
	if failed(c, err) {
		return
	}
	defer rows.Close()
	out := []gin.H{}
	for rows.Next() {
		var version uint32
		var freelancer, decidedBy int64
		var status string
		var total uint64
		var items []byte
		var date any
		if failed(c, rows.Scan(&version, &freelancer, &decidedBy, &status, &total, &items, &date)) {
			return
		}
		out = append(out, gin.H{"version": version, "freelancer_id": freelancer, "decided_by": decidedBy, "status": status, "total": total, "items": json.RawMessage(items), "decided_at": date})
	}
	if failed(c, rows.Err()) {
		return
	}
	rows.Close()
	var legacyStatus sql.NullString
	if failed(c, a.pool.QueryRowContext(c.Request.Context(), `SELECT legacy_offer_status FROM projects WHERE id=$1`, project(c).ID).Scan(&legacyStatus)) {
		return
	}
	legacy := []workspaceOfferItem{}
	if legacyStatus.Valid {
		old, err := a.pool.QueryContext(c.Request.Context(), `SELECT id,label,clause_ref,reason,price,selected FROM project_offer_items WHERE project_id=$1 AND batch_version=0 ORDER BY id`, project(c).ID)
		if failed(c, err) {
			return
		}
		defer old.Close()
		for old.Next() {
			var item workspaceOfferItem
			if failed(c, old.Scan(&item.ID, &item.Label, &item.ClauseRef, &item.Reason, &item.Price, &item.Selected)) {
				return
			}
			legacy = append(legacy, item)
		}
		if failed(c, old.Err()) {
			return
		}
	}
	c.JSON(200, gin.H{"decisions": out, "legacy_status": legacyStatus.String, "legacy_items": legacy})
}
