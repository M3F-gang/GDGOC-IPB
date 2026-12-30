package main

import (
	"context"
	"database/sql"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"github.com/gin-gonic/gin"
	"strconv"
	"strings"
	"trustbridge/db"
)

type escrow struct {
	Mid        int64  `json:"milestone_id"`
	Chain      int64  `json:"chain_id"`
	Contract   string `json:"contract"`
	Token      string `json:"token"`
	Mediator   string `json:"mediator"`
	Client     string `json:"client"`
	Freelancer string `json:"freelancer"`
	Units      int64  `json:"units,string"`
	Hash       string `json:"agreement_hash"`
	ID         string `json:"escrow_id"`
	State      string `json:"state"`
	Reason     string `json:"-"`
	Decision   string `json:"-"`
	Outcome    string `json:"-"`
}

func word(s string) string { return fmt.Sprintf("%064s", strings.TrimPrefix(strings.ToLower(s), "0x")) }
func (e escrow) key() string {
	data, _ := hex.DecodeString(fmt.Sprintf("%064x%s%s%s%064x%s", e.Chain, word(e.Contract), word(e.Client), word(e.Freelancer), e.Units, word(e.Hash)))
	return keccak(data)
}
func getEscrow(ctx context.Context, r db.DBTX, mid int64, lock bool) (e escrow, err error) {
	q := `SELECT milestone_id,e.chain_id,e.contract,d.token,d.mediator,e.client,e.freelancer,e.units,e.agreement_hash,e.escrow_id,e.state,e.reason,e.decision,e.outcome FROM milestone_escrows e JOIN escrow_contracts d ON d.chain_id=e.chain_id AND d.address=e.contract WHERE milestone_id=$1`
	if lock {
		q += " FOR UPDATE OF e"
	}
	err = r.QueryRowContext(ctx, q, mid).Scan(&e.Mid, &e.Chain, &e.Contract, &e.Token, &e.Mediator, &e.Client, &e.Freelancer, &e.Units, &e.Hash, &e.ID, &e.State, &e.Reason, &e.Decision, &e.Outcome)
	return
}
func (a api) escrowInfo(c *gin.Context) {
	ctx := c.Request.Context()
	mid, _ := strconv.ParseInt(c.Param("milestoneId"), 10, 64)
	var allowed bool
	if failed(c, a.pool.QueryRowContext(ctx, `SELECT p.owner_id=$3 OR COALESCE(m.assigned_freelancer_id=$3,false) FROM project_milestones m JOIN projects p ON p.id=m.project_id WHERE m.id=$1 AND p.id=$2`, mid, project(c).ID, user(c).ID).Scan(&allowed)) {
		return
	}
	if !allowed {
		fail(c, 403, "Milestone tidak ditugaskan kepada Anda.")
		return
	}
	e, err := getEscrow(ctx, a.pool, mid, false)
	if err != sql.ErrNoRows && failed(c, err) {
		return
	}
	var networks, history []byte
	if failed(c, a.pool.QueryRowContext(ctx, `SELECT COALESCE(json_agg(json_build_object('chain_id',chain_id,'token',token,'contract',address,'mediator',mediator) ORDER BY chain_id DESC),'[]') FROM escrow_contracts WHERE enabled AND version=2`).Scan(&networks)) {
		return
	}
	if failed(c, a.pool.QueryRowContext(ctx, `SELECT COALESCE(json_agg(t ORDER BY block_number),'[]') FROM escrow_transactions t WHERE escrow_id=$1`, e.ID).Scan(&history)) {
		return
	}
	if strings.HasSuffix(c.Request.URL.Path, "/transactions") {
		c.Data(200, "application/json", history)
		return
	}
	c.JSON(200, gin.H{"networks": json.RawMessage(networks), "escrow": e, "transactions": json.RawMessage(history)})
}
func (a api) prepareEscrow(c *gin.Context) {
	var in struct {
		Chain  int64  `json:"chain_id"`
		Reason string `json:"reason" binding:"max=1000"`
	}
	if !bind(c, &in) {
		return
	}
	ctx := c.Request.Context()
	tx, err := a.pool.BeginTx(ctx, nil)
	if failed(c, err) {
		return
	}
	defer tx.Rollback()
	mid, _, status, amount, _, ok := a.loadMilestoneForUpdate(c, tx)
	if !ok {
		return
	}
	e, err := getEscrow(ctx, tx, mid, true)
	if err == nil {
		if e.Chain != in.Chain {
			fail(c, 409, "Jaringan sudah terkunci.")
			return
		}
		if strings.TrimSpace(in.Reason) != "" {
			if e.State != "funded" || status != "Menunggu tinjauan" {
				fail(c, 409, "Sengketa belum dapat diajukan.")
				return
			}
			if _, err = tx.ExecContext(ctx, `UPDATE milestone_escrows SET reason=$1 WHERE milestone_id=$2`, strings.TrimSpace(in.Reason), mid); failed(c, err) {
				return
			}
		}
	} else if err == sql.ErrNoRows {
		if status != "Menunggu pendanaan" || amount == 0 || in.Reason != "" {
			fail(c, 409, "Milestone belum siap didanai.")
			return
		}
		var aid, block int64
		var snap string
		e.Mid = mid
		e.Chain = in.Chain
		e.State = "prepared"
		e.Units = (int64(amount)*1000000 + 8000) / 16000
		err = tx.QueryRowContext(ctx, `SELECT ag.id,ag.snapshot::text,u.wallet_address,f.wallet_address,d.address,d.token,d.mediator,d.deployment_block
 FROM project_agreements ag JOIN project_milestones m ON m.project_id=ag.project_id
 JOIN users f ON f.id=m.assigned_freelancer_id AND f.wallet_verified_at IS NOT NULL
 JOIN users u ON u.id=$1 AND u.wallet_verified_at IS NOT NULL
 JOIN escrow_contracts d ON d.chain_id=$2 AND d.enabled AND d.version=2
 WHERE m.id=$3 AND ag.state='active' FOR SHARE OF u,f,d`, user(c).ID, e.Chain, mid).Scan(&aid, &snap, &e.Client, &e.Freelancer, &e.Contract, &e.Token, &e.Mediator, &block)
		if err == sql.ErrNoRows {
			fail(c, 409, "Kedua wallet harus diverifikasi dan kontrak harus aktif.")
			return
		}
		if failed(c, err) {
			return
		}
		if e.Client == e.Freelancer || strings.EqualFold(e.Client, e.Mediator) || strings.EqualFold(e.Freelancer, e.Mediator) {
			fail(c, 409, "Gunakan wallet berbeda untuk setiap pihak.")
			return
		}
		var signed agreementSnapshot
		if json.Unmarshal([]byte(snap), &signed) != nil || signed.Rate != 16000 {
			fail(c, 409, "Setujui versi baru dengan kurs mUSDC sebelum deposit.")
			return
		}
		e.Hash = keccak([]byte(fmt.Sprintf("TrustBridge/v2:%d:%d:%d:%s", project(c).ID, mid, aid, snap)))
		e.ID = e.key()
		_, err = tx.ExecContext(ctx, `INSERT INTO milestone_escrows(milestone_id,agreement_id,chain_id,contract,escrow_id,agreement_hash,client,freelancer,units,next_block) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`, mid, aid, e.Chain, e.Contract, e.ID, e.Hash, e.Client, e.Freelancer, e.Units, block)
		if failed(c, err) {
			return
		}
	} else {
		failed(c, err)
		return
	}
	if !failed(c, tx.Commit()) {
		c.JSON(200, e)
	}
}
func (a api) prepareDecision(c *gin.Context) {
	id, ok := disputeID(c)
	if !ok {
		return
	}
	var in struct {
		Action   string `json:"action"`
		Decision string `json:"decision" binding:"required,max=1000"`
	}
	if !bind(c, &in) {
		return
	}
	if (in.Action != "refund" && in.Action != "release") || strings.TrimSpace(in.Decision) == "" {
		fail(c, 400, "Isi alasan dan keputusan.")
		return
	}
	var mid int64
	err := a.pool.QueryRowContext(c.Request.Context(), `UPDATE milestone_escrows e SET outcome=$1,decision=$2 FROM project_disputes d WHERE e.milestone_id=d.milestone_id AND d.id=$3 AND d.assigned_admin=$4 AND d.state='in_review' AND e.state='disputed' RETURNING e.milestone_id`, in.Action, in.Decision, id, user(c).ID).Scan(&mid)
	if failed(c, err) {
		return
	}
	e, err := getEscrow(c.Request.Context(), a.pool, mid, false)
	if !failed(c, err) {
		c.JSON(200, e)
	}
}
