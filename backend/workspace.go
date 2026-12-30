package main

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"fmt"
	"strconv"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/gin-gonic/gin"
)

func nullableJSON(data []byte) any {
	if len(data) == 0 {
		return nil
	}
	return string(data)
}
func checkpointError(state string) string {
	if state == "failed" {
		return "Pemeriksaan repository gagal. Coba ulang."
	}
	return ""
}

type workspaceClause struct {
	ID     int64  `json:"id"`
	Code   string `json:"code"`
	Title  string `json:"title"`
	Detail string `json:"detail"`
}

type workspaceMilestone struct {
	ID             int64      `json:"id"`
	Title          string     `json:"title"`
	Deliverable    string     `json:"deliverable"`
	Criteria       string     `json:"criteria"`
	Amount         uint32     `json:"amount"`
	DueDate        string     `json:"due_date"`
	Status         string     `json:"status"`
	EvidenceURL    string     `json:"evidence_url"`
	EvidenceNote   string     `json:"evidence_note"`
	ClientFeedback string     `json:"client_feedback"`
	TxHash         string     `json:"tx_hash"`
	WalletAddress  string     `json:"wallet_address"`
	ChainID        int64      `json:"chain_id"`
	TxVerifiedAt   *time.Time `json:"tx_verified_at,omitempty"`
}

type workspaceEvent struct {
	ID        int64     `json:"id"`
	Version   string    `json:"version"`
	Actor     string    `json:"actor"`
	Action    string    `json:"action"`
	CreatedAt time.Time `json:"created_at"`
}

type workspaceProject struct {
	ID                 int64                `json:"id"`
	Name               string               `json:"name"`
	Category           string               `json:"category"`
	Scope              string               `json:"scope"`
	Budget             uint32               `json:"budget"`
	Deadline           string               `json:"deadline"`
	RevisionQuota      uint32               `json:"revision_quota"`
	RevisionsUsed      uint32               `json:"revisions_used"`
	AgreementVersion   string               `json:"agreement_version"`
	ApprovedAddonValue uint32               `json:"approved_addon_value"`
	OfferVersion       uint32               `json:"offer_version"`
	OfferStatus        string               `json:"offer_status"`
	ClientName         string               `json:"client_name"`
	ClientWallet       string               `json:"client_wallet"`
	FreelancerLabel    string               `json:"freelancer_label"`
	FreelancerWallet   string               `json:"freelancer_wallet"`
	HasFreelancer      bool                 `json:"has_freelancer"`
	CreatedAt          time.Time            `json:"created_at"`
	Clauses            []workspaceClause    `json:"clauses"`
	Milestones         []workspaceMilestone `json:"milestones"`
	Events             []workspaceEvent     `json:"events"`
	OfferItems         []workspaceOfferItem `json:"offer_items"`
}

type openProjectItem struct {
	ID            int64     `json:"id"`
	Name          string    `json:"name"`
	ClientName    string    `json:"client_name"`
	Category      string    `json:"category"`
	Scope         string    `json:"scope"`
	Budget        uint32    `json:"budget"`
	Deadline      string    `json:"deadline"`
	RevisionQuota uint32    `json:"revision_quota"`
	CreatedAt     time.Time `json:"created_at"`
}

type freelancerDirectoryItem struct {
	UserID       int64  `json:"user_id"`
	DisplayName  string `json:"display_name"`
	Skills       string `json:"skills"`
	Rate         uint32 `json:"rate"`
	Description  string `json:"description"`
	PortfolioURL string `json:"portfolio_url"`
	Invited      bool   `json:"invited"`
}

func freelancerOnly(c *gin.Context) {
	if user(c).Role != "Freelancer" {
		fail(c, 403, "Khusus freelancer.")
	}
}

func normalizeCategory(raw string) string {
	switch strings.TrimSpace(raw) {
	case "Company Profile", "Landing Page", "Web App", "Toko Online":
		return strings.TrimSpace(raw)
	default:
		return "Company Profile"
	}
}

func formatRupiahSimple(n uint32) string {
	s := strconv.FormatUint(uint64(n), 10)
	if len(s) <= 3 {
		return "Rp" + s
	}
	var out strings.Builder
	rem := len(s) % 3
	if rem > 0 {
		out.WriteString(s[:rem])
		out.WriteByte('.')
	}
	for i := rem; i < len(s); i += 3 {
		if i > rem {
			out.WriteByte('.')
		}
		out.WriteString(s[i : i+3])
	}
	return "Rp" + out.String()
}

func (a api) listFreelancers(c *gin.Context) {
	ctx := c.Request.Context()
	query := strings.ToLower(strings.TrimSpace(c.Query("q")))
	var maxRate uint64
	if rawRate := strings.TrimSpace(c.Query("max_rate")); rawRate != "" {
		parsed, err := strconv.ParseUint(rawRate, 10, 32)
		if err != nil {
			fail(c, 400, "Parameter max_rate tidak valid.")
			return
		}
		maxRate = parsed
	}

	invitedMap := map[int64]bool{}
	if rawProj := strings.TrimSpace(c.Query("project_id")); rawProj != "" {
		projID, err := strconv.ParseInt(rawProj, 10, 64)
		if err != nil || projID <= 0 {
			fail(c, 400, "Parameter project_id tidak valid.")
			return
		}
		var memberCheck int64
		err = a.pool.QueryRowContext(
			ctx,
			`SELECT project_id FROM members WHERE project_id = $1 AND user_id = $2`,
			projID,
			user(c).ID,
		).Scan(&memberCheck)
		if errors.Is(err, sql.ErrNoRows) {
			fail(c, 404, "Proyek tidak ditemukan.")
			return
		}
		if failed(c, err) {
			return
		}
		mRows, err := a.pool.QueryContext(
			ctx,
			`SELECT m.user_id FROM members m JOIN users u ON u.id = m.user_id WHERE m.project_id = $1 AND u.role = 'Freelancer'
			 UNION SELECT freelancer_id FROM project_applications WHERE project_id = $2`,
			projID, projID,
		)
		if failed(c, err) {
			return
		}
		defer mRows.Close()
		for mRows.Next() {
			var uid int64
			if failed(c, mRows.Scan(&uid)) {
				return
			}
			invitedMap[uid] = true
		}
		if failed(c, mRows.Err()) {
			return
		}
	}

	rows, err := a.pool.QueryContext(
		ctx,
		`SELECT f.user_id, f.display_name, f.skills, f.rate, f.description, f.portfolio_url
		 FROM freelancer_profiles f
		 JOIN users u ON u.id = f.user_id
		 WHERE u.role = 'Freelancer'
		 ORDER BY f.user_id DESC`,
	)
	if failed(c, err) {
		return
	}
	defer rows.Close()

	out := make([]freelancerDirectoryItem, 0)
	for rows.Next() {
		var item freelancerDirectoryItem
		if failed(c, rows.Scan(&item.UserID, &item.DisplayName, &item.Skills, &item.Rate, &item.Description, &item.PortfolioURL)) {
			return
		}
		if maxRate > 0 && uint64(item.Rate) > maxRate {
			continue
		}
		if query != "" {
			haystack := strings.ToLower(item.DisplayName + " " + item.Skills + " " + item.Description)
			matched := false
			for _, token := range strings.Fields(query) {
				if len(token) >= 2 && strings.Contains(haystack, token) {
					matched = true
					break
				}
			}
			if !matched && !strings.Contains(haystack, query) {
				continue
			}
		}
		item.Invited = invitedMap[item.UserID]
		out = append(out, item)
	}
	if failed(c, rows.Err()) {
		return
	}
	c.JSON(200, out)
}

func (a api) listWorkspaceProjects(c *gin.Context) {
	ctx := c.Request.Context()
	rows, err := a.pool.QueryContext(
		ctx,
		`SELECT p.id, p.name, p.category, p.scope, p.budget, p.deadline,
		        p.revision_quota, p.revisions_used, p.agreement_version,
		        p.approved_addon_value, p.offer_version, p.offer_status, p.created_at
		 FROM projects p
		 JOIN members m ON m.project_id = p.id
		 WHERE m.user_id = $1
		 ORDER BY p.id DESC`,
		user(c).ID,
	)
	if failed(c, err) {
		return
	}
	defer rows.Close()

	projects := make([]workspaceProject, 0)
	for rows.Next() {
		var p workspaceProject
		if failed(c, rows.Scan(
			&p.ID, &p.Name, &p.Category, &p.Scope, &p.Budget, &p.Deadline,
			&p.RevisionQuota, &p.RevisionsUsed, &p.AgreementVersion,
			&p.ApprovedAddonValue, &p.OfferVersion, &p.OfferStatus, &p.CreatedAt,
		)) {
			return
		}
		p.Clauses = make([]workspaceClause, 0)
		p.Milestones = make([]workspaceMilestone, 0)
		p.Events = make([]workspaceEvent, 0)
		p.OfferItems = make([]workspaceOfferItem, 0)
		projects = append(projects, p)
	}
	if failed(c, rows.Err()) {
		return
	}

	for i := range projects {
		if failed(c, a.hydrateWorkspaceProject(ctx, &projects[i])) {
			return
		}
	}
	c.JSON(200, projects)
}

func (a api) getWorkspaceProjectDetail(c *gin.Context) {
	ctx := c.Request.Context()
	base := project(c)
	var p workspaceProject
	err := a.pool.QueryRowContext(
		ctx,
		`SELECT id, name, category, scope, budget, deadline,
		        revision_quota, revisions_used, agreement_version,
		        approved_addon_value, offer_version, offer_status, created_at
		 FROM projects
		 WHERE id = $1`,
		base.ID,
	).Scan(
		&p.ID, &p.Name, &p.Category, &p.Scope, &p.Budget, &p.Deadline,
		&p.RevisionQuota, &p.RevisionsUsed, &p.AgreementVersion,
		&p.ApprovedAddonValue, &p.OfferVersion, &p.OfferStatus, &p.CreatedAt,
	)
	if failed(c, err) {
		return
	}
	p.Clauses = make([]workspaceClause, 0)
	p.Milestones = make([]workspaceMilestone, 0)
	p.Events = make([]workspaceEvent, 0)
	p.OfferItems = make([]workspaceOfferItem, 0)
	if failed(c, a.hydrateWorkspaceProject(ctx, &p)) {
		return
	}
	c.JSON(200, p)
}

func (a api) hydrateWorkspaceProject(ctx context.Context, p *workspaceProject) error {
	mRows, err := a.pool.QueryContext(
		ctx,
		`SELECT u.role, u.name, COALESCE(f.display_name, ''), COALESCE(u.wallet_address, '')
		 FROM members m
		 JOIN users u ON u.id = m.user_id
		 LEFT JOIN freelancer_profiles f ON f.user_id = u.id
		 WHERE m.project_id = $1
		 ORDER BY u.id ASC`,
		p.ID,
	)
	if err != nil {
		return err
	}
	defer mRows.Close()
	freelancers := make([]string, 0)
	for mRows.Next() {
		var role, name, displayName, wallet string
		if err := mRows.Scan(&role, &name, &displayName, &wallet); err != nil {
			return err
		}
		cleanWallet := strings.ToLower(strings.TrimSpace(wallet))
		if role == "Pelanggan biasa" && p.ClientName == "" {
			p.ClientName = name
			p.ClientWallet = cleanWallet
		}
		if role == "Freelancer" {
			if strings.TrimSpace(displayName) != "" {
				freelancers = append(freelancers, displayName)
			} else {
				freelancers = append(freelancers, name)
			}
			if p.FreelancerWallet == "" && cleanWallet != "" {
				p.FreelancerWallet = cleanWallet
			}
		}
	}
	if err := mRows.Err(); err != nil {
		return err
	}
	if p.ClientName == "" {
		p.ClientName = "Pelanggan"
	}
	if len(freelancers) > 0 {
		p.HasFreelancer = true
		p.FreelancerLabel = strings.Join(freelancers, ", ")
	} else {
		p.FreelancerLabel = "Belum ditugaskan"
	}

	cRows, err := a.pool.QueryContext(
		ctx,
		`SELECT id, code, title, detail FROM project_clauses WHERE project_id = $1 ORDER BY id ASC`,
		p.ID,
	)
	if err != nil {
		return err
	}
	defer cRows.Close()
	for cRows.Next() {
		var cl workspaceClause
		if err := cRows.Scan(&cl.ID, &cl.Code, &cl.Title, &cl.Detail); err != nil {
			return err
		}
		p.Clauses = append(p.Clauses, cl)
	}
	if err := cRows.Err(); err != nil {
		return err
	}

	msRows, err := a.pool.QueryContext(
		ctx,
		`SELECT id, title, deliverable, criteria, amount, due_date, status,
		        evidence_url, evidence_note, client_feedback,
		        tx_hash, wallet_address, chain_id, tx_verified_at
		 FROM project_milestones
		 WHERE project_id = $1
		 ORDER BY id ASC`,
		p.ID,
	)
	if err != nil {
		return err
	}
	defer msRows.Close()
	for msRows.Next() {
		var ms workspaceMilestone
		var txVerifiedAt sql.NullTime
		if err := msRows.Scan(
			&ms.ID, &ms.Title, &ms.Deliverable, &ms.Criteria, &ms.Amount,
			&ms.DueDate, &ms.Status, &ms.EvidenceURL, &ms.EvidenceNote, &ms.ClientFeedback,
			&ms.TxHash, &ms.WalletAddress, &ms.ChainID, &txVerifiedAt,
		); err != nil {
			return err
		}
		if txVerifiedAt.Valid {
			t := txVerifiedAt.Time
			ms.TxVerifiedAt = &t
		}
		p.Milestones = append(p.Milestones, ms)
	}
	if err := msRows.Err(); err != nil {
		return err
	}

	eRows, err := a.pool.QueryContext(
		ctx,
		`SELECT id, version, actor, action, created_at
		 FROM project_events
		 WHERE project_id = $1
		 ORDER BY id DESC
		 LIMIT 100`,
		p.ID,
	)
	if err != nil {
		return err
	}
	defer eRows.Close()
	for eRows.Next() {
		var ev workspaceEvent
		if err := eRows.Scan(&ev.ID, &ev.Version, &ev.Actor, &ev.Action, &ev.CreatedAt); err != nil {
			return err
		}
		p.Events = append(p.Events, ev)
	}
	if err := eRows.Err(); err != nil {
		return err
	}

	oRows, err := a.pool.QueryContext(
		ctx,
		`SELECT id, label, clause_ref, reason, price, selected
		 FROM project_offer_items
		 WHERE project_id = $1 AND batch_version = $2
		 ORDER BY id ASC`,
		p.ID, p.OfferVersion,
	)
	if err != nil {
		return err
	}
	defer oRows.Close()
	for oRows.Next() {
		var item workspaceOfferItem
		if err := oRows.Scan(&item.ID, &item.Label, &item.ClauseRef, &item.Reason, &item.Price, &item.Selected); err != nil {
			return err
		}
		p.OfferItems = append(p.OfferItems, item)
	}
	return oRows.Err()
}

func (a api) listOpenProjects(c *gin.Context) {
	ctx := c.Request.Context()
	category := strings.TrimSpace(c.Query("category"))
	rows, err := a.pool.QueryContext(
		ctx,
		`SELECT p.id, p.name, p.category, p.scope, p.budget, p.deadline, p.revision_quota, p.created_at,
		        COALESCE((
		          SELECT u.name FROM members m2
		          JOIN users u ON u.id = m2.user_id
		          WHERE m2.project_id = p.id AND u.role = 'Pelanggan biasa'
		          ORDER BY u.id ASC LIMIT 1
		        ), 'Pelanggan') AS client_name
		 FROM projects p
		 WHERE NOT EXISTS (
		   SELECT 1 FROM members mf
		   JOIN users uf ON uf.id = mf.user_id
		   WHERE mf.project_id = p.id AND uf.role = 'Freelancer'
		 )
		 ORDER BY p.id DESC`,
	)
	if failed(c, err) {
		return
	}
	defer rows.Close()

	out := make([]openProjectItem, 0)
	for rows.Next() {
		var item openProjectItem
		if failed(c, rows.Scan(
			&item.ID, &item.Name, &item.Category, &item.Scope, &item.Budget,
			&item.Deadline, &item.RevisionQuota, &item.CreatedAt, &item.ClientName,
		)) {
			return
		}
		if category != "" && category != "Semua" && item.Category != category {
			continue
		}
		out = append(out, item)
	}
	if failed(c, rows.Err()) {
		return
	}
	c.JSON(200, out)
}

func (a api) joinOpenProject(c *gin.Context) {
	projID, err := strconv.ParseInt(c.Param("id"), 10, 64)
	if err != nil || projID <= 0 {
		fail(c, 400, "ID proyek tidak valid.")
		return
	}
	ctx := c.Request.Context()
	u := user(c)

	tx, err := a.pool.BeginTx(ctx, nil)
	if failed(c, err) {
		return
	}
	defer tx.Rollback()

	var owner sql.NullInt64
	err = tx.QueryRowContext(ctx, `SELECT owner_id FROM projects WHERE id = $1 FOR UPDATE`, projID).Scan(&owner)
	if failed(c, err) {
		return
	}

	if !owner.Valid {
		fail(c, 409, "Pemilik proyek belum ditentukan.")
		return
	}
	var occupied bool
	if failed(c, tx.QueryRowContext(ctx, `SELECT EXISTS(SELECT 1 FROM members m JOIN users u ON u.id=m.user_id WHERE m.project_id=$1 AND u.role='Freelancer')`, projID).Scan(&occupied)) {
		return
	}
	if occupied {
		fail(c, 409, "Proyek tidak sedang terbuka untuk lamaran.")
		return
	}
	var member bool
	if failed(c, tx.QueryRowContext(ctx, `SELECT EXISTS(SELECT 1 FROM members WHERE project_id=$1 AND user_id=$2)`, projID, u.ID).Scan(&member)) {
		return
	}
	if member {
		fail(c, 409, "Anda sudah menjadi anggota proyek.")
		return
	}
	_, err = tx.ExecContext(ctx, `INSERT INTO project_applications(project_id,freelancer_id,state) VALUES($1,$2,'applied')`, projID, u.ID)
	if duplicate(err) {
		fail(c, 409, "Lamaran atau undangan sudah ada.")
		return
	}
	if failed(c, err) {
		return
	}
	if failed(c, tx.Commit()) {
		return
	}
	c.JSON(200, gin.H{"id": projID})
}

func (a api) removeMember(c *gin.Context) {
	targetID, err := strconv.ParseInt(c.Param("userId"), 10, 64)
	if err != nil || targetID <= 0 {
		fail(c, 400, "ID anggota tidak valid.")
		return
	}
	p := project(c)
	if targetID == user(c).ID {
		fail(c, 400, "Pemilik proyek tidak dapat menghapus diri sendiri.")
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
	var assigned bool
	if failed(c, tx.QueryRowContext(ctx, `SELECT EXISTS(SELECT 1 FROM project_milestones WHERE project_id=$1 AND assigned_freelancer_id=$2)`, p.ID, targetID).Scan(&assigned)) {
		return
	}
	if assigned {
		fail(c, 409, "Freelancer masih bertanggung jawab atas milestone.")
		return
	}
	res, err := tx.ExecContext(
		ctx,
		`DELETE FROM members m
		 USING users u
		 WHERE u.id = m.user_id AND m.project_id = $1 AND m.user_id = $2 AND u.role = 'Freelancer'`,
		p.ID,
		targetID,
	)
	if failed(c, err) {
		return
	}
	affected, _ := res.RowsAffected()
	applicationResult, err := tx.ExecContext(ctx, `DELETE FROM project_applications WHERE project_id=$1 AND freelancer_id=$2`, p.ID, targetID)
	if failed(c, err) {
		return
	}
	applicationsAffected, err := applicationResult.RowsAffected()
	if failed(c, err) {
		return
	}
	if affected == 0 && applicationsAffected == 0 {
		fail(c, 404, "Freelancer atau undangan tidak ditemukan.")
		return
	}
	if failed(c, tx.Commit()) {
		return
	}
	c.Status(204)
}

func (a api) loadMilestoneForUpdate(c *gin.Context, tx *sql.Tx) (int64, string, string, uint32, string, bool) {
	msID, err := strconv.ParseInt(c.Param("milestoneId"), 10, 64)
	if err != nil || msID <= 0 {
		fail(c, 400, "ID milestone tidak valid.")
		return 0, "", "", 0, "", false
	}
	p := project(c)
	var title, status, version string
	var amount uint32
	var owner, assignee sql.NullInt64
	var onchain bool
	err = tx.QueryRowContext(
		c.Request.Context(),
		`SELECT m.title, m.status, m.amount, p.agreement_version, p.owner_id, m.assigned_freelancer_id, (m.tx_hash<>'' OR EXISTS(SELECT 1 FROM milestone_escrows e WHERE e.milestone_id=m.id))
		 FROM project_milestones m
		 JOIN projects p ON p.id = m.project_id
		 WHERE m.id = $1 AND m.project_id = $2
		 FOR UPDATE`,
		msID,
		p.ID,
	).Scan(&title, &status, &amount, &version, &owner, &assignee, &onchain)
	if failed(c, err) {
		return 0, "", "", 0, "", false
	}
	actor := user(c)
	if actor.Role == "Pelanggan biasa" && (!owner.Valid || owner.Int64 != actor.ID) || actor.Role == "Freelancer" && (!assignee.Valid || assignee.Int64 != actor.ID) {
		fail(c, 403, "Anda bukan pihak yang ditugaskan pada milestone ini.")
		return 0, "", "", 0, "", false
	}
	if onchain {
		switch {
		case strings.HasSuffix(c.FullPath(), "/fund") || strings.HasSuffix(c.FullPath(), "/approve") || strings.HasSuffix(c.FullPath(), "/dispute") || c.Request.Method == "DELETE":
			fail(c, 409, "Milestone ini menggunakan escrow blockchain.")
			return 0, "", "", 0, "", false
		}
		return msID, title, status, amount, version, true
	}
	err = activeAgreementForProject(c.Request.Context(), tx, p.ID)
	if errors.Is(err, errAgreementPending) {
		fail(c, 409, "Semua pihak harus menyetujui kesepakatan sebelum melanjutkan.")
		return 0, "", "", 0, "", false
	}
	if failed(c, err) {
		return 0, "", "", 0, "", false
	}
	return msID, title, status, amount, version, true
}

func (a api) fundMilestone(c *gin.Context) {
	ctx := c.Request.Context()
	tx, err := a.pool.BeginTx(ctx, nil)
	if failed(c, err) {
		return
	}
	defer tx.Rollback()

	msID, title, status, amount, version, ok := a.loadMilestoneForUpdate(c, tx)
	if !ok {
		return
	}
	if status != "Menunggu pendanaan" {
		fail(c, 409, "Milestone tidak dalam status menunggu pendanaan.")
		return
	}
	if _, err = tx.ExecContext(ctx, `UPDATE project_milestones SET status = 'Didanai (simulasi)' WHERE id = $1 AND project_id = $2`, msID, project(c).ID); failed(c, err) {
		return
	}
	action := fmt.Sprintf("Pendanaan simulasi %s dicatat untuk %s.", formatRupiahSimple(amount), title)
	if _, err = tx.ExecContext(ctx, `INSERT INTO project_events (project_id, version, actor, action) VALUES ($1, $2, 'Klien', $3)`, project(c).ID, version, action); failed(c, err) {
		return
	}
	if failed(c, tx.Commit()) {
		return
	}
	c.JSON(200, gin.H{"id": msID, "status": "Didanai (simulasi)"})
}

func (a api) submitMilestoneProof(c *gin.Context) {
	var in struct {
		EvidenceURL  string `json:"evidence_url" binding:"required"`
		EvidenceNote string `json:"evidence_note"`
	}
	if !bind(c, &in) {
		return
	}
	evidenceURL := strings.TrimSpace(in.EvidenceURL)
	evidenceNote := strings.TrimSpace(in.EvidenceNote)
	if !validPortfolio(evidenceURL) {
		fail(c, 400, "Masukkan tautan bukti lengkap yang diawali https:// atau http://.")
		return
	}
	if utf8.RuneCountInString(evidenceNote) > 1000 {
		fail(c, 400, "Catatan bukti maksimal 1.000 karakter.")
		return
	}
	ctx := c.Request.Context()
	var host, path string
	repositoryErr := a.pool.QueryRowContext(ctx, `SELECT host,path FROM project_repositories WHERE project_id=$1`, project(c).ID).Scan(&host, &path)
	var checkpoint string
	var previous string
	var changes []byte
	var snapshotData []byte
	checkpointStatus := "not_connected"
	if repositoryErr == nil {
		repo, inspectErr := newRepositoryClient().inspect(ctx, repositoryAddress{Host: host, Path: path})
		if inspectErr != nil {
			checkpointStatus = "failed"
		} else {
			checkpoint = repo.Commit
			err := a.pool.QueryRowContext(ctx, `SELECT commit_hash FROM repository_checkpoints WHERE project_id=$1 AND state IN ('baseline','recorded') AND commit_hash<>'' ORDER BY id DESC LIMIT 1`, project(c).ID).Scan(&previous)
			if err != nil {
				checkpointStatus = "failed"
			} else {
				comparison, compareErr := newRepositoryClient().compare(ctx, repositoryAddress{Host: host, Path: path}, previous, checkpoint)
				if compareErr != nil {
					checkpointStatus = "failed"
				} else {
					changes, compareErr = json.Marshal(comparison)
					if compareErr != nil {
						checkpointStatus = "failed"
					} else {
						checkpointStatus = "recorded"
						snapshotData = captureRepositorySnapshot(ctx, repositoryAddress{Host: host, Path: path}, checkpoint)
					}
				}
			}
		}
	} else if !errors.Is(repositoryErr, sql.ErrNoRows) {
		if failed(c, repositoryErr) {
			return
		}
	}
	tx, err := a.pool.BeginTx(ctx, nil)
	if failed(c, err) {
		return
	}
	defer tx.Rollback()

	if checkpointStatus == "recorded" {
		var lockedID int64
		if failed(c, tx.QueryRowContext(ctx, `SELECT id FROM projects WHERE id=$1 FOR UPDATE`, project(c).ID).Scan(&lockedID)) {
			return
		}
		var latest string
		err = tx.QueryRowContext(ctx, `SELECT commit_hash FROM repository_checkpoints WHERE project_id=$1 AND state IN ('baseline','recorded') ORDER BY id DESC LIMIT 1`, project(c).ID).Scan(&latest)
		if failed(c, err) {
			return
		}
		if latest != previous {
			checkpointStatus = "failed"
			changes = nil
			snapshotData = nil
		}
	}

	msID, title, status, _, version, ok := a.loadMilestoneForUpdate(c, tx)
	if !ok {
		return
	}
	if status != "Didanai (simulasi)" && status != "Didanai (testnet)" && status != "Perlu revisi" {
		fail(c, 409, "Bukti hasil hanya dapat dikirim saat milestone aktif atau perlu revisi.")
		return
	}
	if _, err = tx.ExecContext(
		ctx,
		`UPDATE project_milestones SET status = 'Menunggu tinjauan', evidence_url = $1, evidence_note = $2 WHERE id = $3 AND project_id = $4`,
		evidenceURL, evidenceNote, msID, project(c).ID,
	); failed(c, err) {
		return
	}
	action := fmt.Sprintf("Mengirim bukti hasil untuk %s.", title)
	if _, err = tx.ExecContext(ctx, `INSERT INTO project_events (project_id, version, actor, action) VALUES ($1, $2, 'Freelancer', $3)`, project(c).ID, version, action); failed(c, err) {
		return
	}
	if _, err = tx.ExecContext(ctx, `INSERT INTO milestone_evidence(project_id,milestone_id,user_id,evidence_url,evidence_note,created_at) VALUES($1,$2,$3,$4,$5,NOW())`, project(c).ID, msID, user(c).ID, evidenceURL, evidenceNote); failed(c, err) {
		return
	}
	if checkpointStatus == "recorded" || checkpointStatus == "failed" {
		if _, err = tx.ExecContext(ctx, `INSERT INTO repository_checkpoints(project_id,milestone_id,commit_hash,previous_hash,state,changes_json,error_message,files_json) VALUES($1,$2,$3,$4,$5,$6,$7,$8)`, project(c).ID, msID, checkpoint, previous, checkpointStatus, nullableJSON(changes), checkpointError(checkpointStatus), nullableJSON(snapshotData)); failed(c, err) {
			return
		}
	}
	if failed(c, tx.Commit()) {
		return
	}
	c.JSON(200, gin.H{"id": msID, "status": "Menunggu tinjauan", "checkpoint_status": checkpointStatus})
}

func (a api) approveMilestone(c *gin.Context) {
	ctx := c.Request.Context()
	tx, err := a.pool.BeginTx(ctx, nil)
	if failed(c, err) {
		return
	}
	defer tx.Rollback()

	msID, title, status, amount, version, ok := a.loadMilestoneForUpdate(c, tx)
	if !ok {
		return
	}
	if status != "Menunggu tinjauan" {
		fail(c, 409, "Milestone belum siap disetujui.")
		return
	}
	if _, err = tx.ExecContext(ctx, `UPDATE project_milestones SET status = 'Disetujui' WHERE id = $1 AND project_id = $2`, msID, project(c).ID); failed(c, err) {
		return
	}
	action := fmt.Sprintf("Menyetujui bukti hasil dan melepas dana simulasi %s untuk %s.", formatRupiahSimple(amount), title)
	if _, err = tx.ExecContext(ctx, `INSERT INTO project_events (project_id, version, actor, action) VALUES ($1, $2, 'Klien', $3)`, project(c).ID, version, action); failed(c, err) {
		return
	}
	if failed(c, tx.Commit()) {
		return
	}
	c.JSON(200, gin.H{"id": msID, "status": "Disetujui"})
}

func (a api) requestMilestoneRevision(c *gin.Context) {
	var in struct {
		Note string `json:"note" binding:"required"`
	}
	if !bind(c, &in) {
		return
	}
	note := strings.TrimSpace(in.Note)
	if note == "" || utf8.RuneCountInString(note) > 1000 {
		fail(c, 400, "Tuliskan catatan revisi (1 sampai 1.000 karakter).")
		return
	}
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
	if status != "Menunggu tinjauan" {
		fail(c, 409, "Revisi hanya dapat diminta saat milestone menunggu tinjauan.")
		return
	}
	var revisionsUsed, revisionQuota uint32
	if failed(c, tx.QueryRowContext(ctx, `SELECT revisions_used,revision_quota FROM projects WHERE id=$1 FOR UPDATE`, project(c).ID).Scan(&revisionsUsed, &revisionQuota)) {
		return
	}
	if revisionsUsed >= revisionQuota {
		fail(c, 409, "Jatah revisi habis. Ajukan penawaran tambahan atau kesepakatan baru.")
		return
	}
	if _, err = tx.ExecContext(
		ctx,
		`UPDATE project_milestones SET status = 'Perlu revisi', client_feedback = $1 WHERE id = $2 AND project_id = $3`,
		note, msID, project(c).ID,
	); failed(c, err) {
		return
	}
	if _, err = tx.ExecContext(
		ctx,
		`UPDATE projects SET revisions_used = revisions_used + 1 WHERE id = $1`,
		project(c).ID,
	); failed(c, err) {
		return
	}
	if _, err = tx.ExecContext(ctx, `INSERT INTO milestone_revision_requests(project_id,milestone_id,requested_by,note) VALUES($1,$2,$3,$4)`, project(c).ID, msID, user(c).ID, note); failed(c, err) {
		return
	}
	action := fmt.Sprintf("Meminta revisi pada %s: %s", title, note)
	if _, err = tx.ExecContext(ctx, `INSERT INTO project_events (project_id, version, actor, action) VALUES ($1, $2, 'Klien', $3)`, project(c).ID, version, action); failed(c, err) {
		return
	}
	if failed(c, tx.Commit()) {
		return
	}
	c.JSON(200, gin.H{"id": msID, "status": "Perlu revisi"})
}

func (a api) disputeMilestone(c *gin.Context) {
	var in struct {
		Reason string `json:"reason" binding:"required"`
	}
	if !bind(c, &in) {
		return
	}
	reason := strings.TrimSpace(in.Reason)
	if reason == "" || utf8.RuneCountInString(reason) > 1000 {
		fail(c, 400, "Tuliskan alasan perbedaan pendapat (1 sampai 1.000 karakter).")
		return
	}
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
	if status != "Menunggu tinjauan" {
		fail(c, 409, "Perbedaan pendapat hanya dapat diajukan saat milestone menunggu tinjauan.")
		return
	}
	if _, err = tx.ExecContext(
		ctx,
		`UPDATE project_milestones SET status = 'Sengketa terbuka', client_feedback = $1 WHERE id = $2 AND project_id = $3`,
		reason, msID, project(c).ID,
	); failed(c, err) {
		return
	}
	var disputeID int64
	if err = tx.QueryRowContext(ctx, `INSERT INTO project_disputes(project_id,milestone_id,opened_by,reason) VALUES($1,$2,$3,$4) RETURNING id`, project(c).ID, msID, user(c).ID, reason).Scan(&disputeID); failed(c, err) {
		return
	}
	if _, err = tx.ExecContext(ctx, `INSERT INTO dispute_events(dispute_id,actor_id,action,note) VALUES($1,$2,'opened',$3)`, disputeID, user(c).ID, reason); failed(c, err) {
		return
	}
	action := fmt.Sprintf("Mengajukan perbedaan pendapat pada %s: %s", title, reason)
	if _, err = tx.ExecContext(ctx, `INSERT INTO project_events (project_id, version, actor, action) VALUES ($1, $2, 'Klien', $3)`, project(c).ID, version, action); failed(c, err) {
		return
	}
	if failed(c, tx.Commit()) {
		return
	}
	c.JSON(200, gin.H{"id": msID, "status": "Sengketa terbuka"})
}
