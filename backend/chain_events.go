package main

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"github.com/gin-gonic/gin"
	"log/slog"
	"net/http"
	"strconv"
	"strings"
	"time"
)

type chainLog struct {
	Address         string
	Topics          []string
	Data            string
	LogIndex        string
	TransactionHash string
	Removed         bool
}

var labels = map[string]string{"fund": "Deposited", "release": "Released", "refund": "Refunded", "dispute": "Disputed"}

func rpc(ctx context.Context, url, method string, params []any, dst any) error {
	payload, _ := json.Marshal(gin.H{"jsonrpc": "2.0", "id": 1, "method": method, "params": params})
	req, err := http.NewRequestWithContext(ctx, "POST", url, bytes.NewReader(payload))
	if err != nil {
		return err
	}
	req.Header.Set("Content-Type", "application/json")
	res, err := (&http.Client{Timeout: 10 * time.Second}).Do(req)
	if err != nil {
		return err
	}
	defer res.Body.Close()
	var out struct{ Result json.RawMessage }
	if res.StatusCode != 200 || json.NewDecoder(res.Body).Decode(&out) != nil || len(out.Result) == 0 {
		return errors.New("RPC unavailable")
	}
	return json.Unmarshal(out.Result, dst)
}
func number(hex string) (int64, error) {
	return strconv.ParseInt(strings.TrimPrefix(hex, "0x"), 16, 64)
}
func height(ctx context.Context, chain int64) (int64, error) {
	url, ok := rpcURLForChain(chain)
	var id, latest string
	if !ok || rpc(ctx, url, "eth_chainId", []any{}, &id) != nil || id != fmt.Sprintf("0x%x", chain) || rpc(ctx, url, "eth_blockNumber", []any{}, &latest) != nil {
		return 0, errors.New("wrong chain or unavailable RPC")
	}
	return number(latest)
}
func (e escrow) eventIndex(r *rpcReceiptResult, action, hash string) (int64, bool) {
	if r == nil || r.Status != "0x1" || !strings.EqualFold(hash, r.TransactionHash) || !strings.EqualFold(r.To, e.Contract) || e.ID != e.key() {
		return 0, false
	}
	sender := e.Client
	if action == "refund" || action == "release" && e.State == "disputed" {
		sender = e.Mediator
	}
	if !strings.EqualFold(sender, r.From) {
		return 0, false
	}
	topic := keccak([]byte("Escrow" + labels[action] + "(bytes32,address,address,uint256,bytes32)"))
	for _, l := range r.Logs {
		if l.Removed || !strings.EqualFold(l.Address, e.Contract) || !strings.EqualFold(l.TransactionHash, hash) || len(l.Topics) != 4 {
			continue
		}
		if strings.ToLower(strings.Join(l.Topics, "")) != topic+e.ID+"0x"+word(e.Client)+"0x"+word(e.Freelancer) || strings.ToLower(l.Data) != fmt.Sprintf("0x%064x%s", e.Units, word(e.Hash)) {
			continue
		}
		idx, err := number(l.LogIndex)
		return idx, err == nil && idx >= 0
	}
	return 0, false
}
func (a api) verifyMilestoneTx(c *gin.Context) {
	var in struct {
		Hash   string `json:"tx_hash"`
		Chain  int64  `json:"chain_id"`
		Action string `json:"action"`
	}
	if !bind(c, &in) {
		return
	}
	in.Hash = strings.ToLower(in.Hash)
	url, ok := rpcURLForChain(in.Chain)
	if !ok || labels[in.Action] == "" || !txHashRe.MatchString(in.Hash) {
		fail(c, 400, "Jaringan, aksi, atau transaksi tidak valid.")
		return
	}
	ctx := c.Request.Context()
	r, err := verifyTxReceipt(ctx, url, in.Hash)
	if err != nil {
		fail(c, 502, "RPC belum tersedia.")
		return
	}
	if r == nil || r.Status != "0x1" {
		fail(c, 409, "Transaksi belum berhasil.")
		return
	}
	var mid int64
	admin := c.Param("dispute") != ""
	if admin {
		id, valid := disputeID(c)
		if !valid {
			return
		}
		err = a.pool.QueryRowContext(ctx, "SELECT milestone_id FROM project_disputes WHERE id=$1 AND assigned_admin=$2", id, user(c).ID).Scan(&mid)
	} else {
		err = a.pool.QueryRowContext(ctx, "SELECT m.id FROM project_milestones m JOIN projects p ON p.id=m.project_id WHERE m.id=$1 AND p.id=$2 AND p.owner_id=$3", c.Param("milestoneId"), project(c).ID, user(c).ID).Scan(&mid)
	}
	if failed(c, err) {
		return
	}
	e, err := getEscrow(ctx, a.pool, mid, false)
	if failed(c, err) {
		return
	}
	if e.Chain != in.Chain || admin != strings.EqualFold(r.From, e.Mediator) {
		fail(c, 403, "Wallet tidak sesuai.")
		return
	}
	head, err := height(ctx, in.Chain)
	if err != nil {
		fail(c, 502, "RPC belum tersedia.")
		return
	}
	if err = a.applyEvent(ctx, e, r, in.Action, in.Hash, head); err != nil {
		fail(c, 409, "Event belum terkonfirmasi atau tidak cocok dengan milestone.")
		return
	}
	c.JSON(200, gin.H{"id": mid, "tx_hash": in.Hash, "chain_id": in.Chain, "action": in.Action})
}

var mismatch = errors.New("escrow event mismatch")

func (a api) applyEvent(ctx context.Context, e escrow, r *rpcReceiptResult, action, hash string, head int64) error {
	block, err := number(r.BlockNumber)
	if err != nil || block < 1 || head <= block {
		return mismatch
	}
	tx, err := a.pool.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()
	var pid, owner int64
	var version string
	if err = tx.QueryRowContext(ctx, `SELECT m.project_id,p.owner_id,p.agreement_version FROM project_milestones m JOIN projects p ON p.id=m.project_id WHERE m.id=$1 FOR UPDATE`, e.Mid).Scan(&pid, &owner, &version); err != nil {
		return err
	}
	e, err = getEscrow(ctx, tx, e.Mid, true)
	if err != nil {
		return err
	}
	var done bool
	if err = tx.QueryRowContext(ctx, `SELECT EXISTS(SELECT 1 FROM escrow_transactions WHERE escrow_id=$1 AND action=$2 AND tx_hash=$3)`, e.ID, action, hash).Scan(&done); err != nil || done {
		return err
	}
	idx, valid := e.eventIndex(r, action, hash)
	if !valid {
		return mismatch
	}
	var status, next string
	switch {
	case action == "fund" && e.State == "prepared":
		status = "Didanai (testnet)"
		next = "funded"
	case action == "dispute" && e.State == "funded":
		status = "Sengketa terbuka"
		next = "disputed"
		if e.Reason == "" {
			e.Reason = "Sengketa dibuka langsung melalui kontrak."
		}
		_, err = tx.ExecContext(ctx, `WITH d AS (INSERT INTO project_disputes(project_id,milestone_id,opened_by,reason) VALUES($1,$2,$3,$4) RETURNING id) INSERT INTO dispute_events(dispute_id,actor_id,action,note) SELECT id,$3,'opened',$4 FROM d`, pid, e.Mid, owner, e.Reason)
	case action == "release" && (e.State == "funded" || e.State == "disputed"):
		status = "Disetujui"
		next = "released"
	case action == "refund" && e.State == "disputed":
		status = "Dikembalikan"
		next = "refunded"
	default:
		return mismatch
	}
	if err != nil {
		return err
	}
	if e.State == "disputed" {
		if e.Decision == "" || action != e.Outcome {
			e.Decision = "Transaksi mediator dikonfirmasi langsung di blockchain."
		}
		_, err = tx.ExecContext(ctx, `WITH d AS (UPDATE project_disputes SET state='resolved',decision=$1,outcome=$2,resolved_at=NOW() WHERE milestone_id=$3 AND state IN ('open','in_review') RETURNING id,assigned_admin) INSERT INTO dispute_events(dispute_id,actor_id,action,note) SELECT id,assigned_admin,'resolved',$1 FROM d`, e.Decision, action, e.Mid)
		if err != nil {
			return err
		}
	}
	if _, err = tx.ExecContext(ctx, `INSERT INTO escrow_transactions(chain_id,tx_hash,log_index,escrow_id,action,sender,block_number) VALUES($1,$2,$3,$4,$5,$6,$7)`, e.Chain, hash, idx, e.ID, action, r.From, block); err != nil {
		return err
	}
	if _, err = tx.ExecContext(ctx, `UPDATE milestone_escrows SET state=$1 WHERE milestone_id=$2`, next, e.Mid); err != nil {
		return err
	}
	if _, err = tx.ExecContext(ctx, `UPDATE project_milestones SET status=$1,tx_hash=$2,chain_id=$3,wallet_address=$4,tx_verified_at=NOW() WHERE id=$5`, status, hash, e.Chain, r.From, e.Mid); err != nil {
		return err
	}
	if _, err = tx.ExecContext(ctx, `INSERT INTO project_events(project_id,version,actor,action) VALUES($1,$2,'Escrow', $3)`, pid, version, fmt.Sprintf("Milestone #%d: %s (%s)", e.Mid, next, hash)); err != nil {
		return err
	}
	return tx.Commit()
}
func (a api) reconcile(ctx context.Context) {
	ticker := time.NewTicker(30 * time.Second)
	defer ticker.Stop()
	for {
		select {
		case <-ctx.Done():
			return
		case <-ticker.C:
			rows, err := a.pool.QueryContext(ctx, `SELECT milestone_id,next_block FROM milestone_escrows WHERE state IN ('prepared','funded','disputed') ORDER BY next_block`)
			if err != nil {
				continue
			}
			var pending [][2]int64
			for rows.Next() {
				var pair [2]int64
				if rows.Scan(&pair[0], &pair[1]) == nil {
					pending = append(pending, pair)
				}
			}
			rows.Close()
			for _, pair := range pending {
				if err = a.syncEscrow(ctx, pair[0], pair[1]); err != nil {
					slog.Warn("escrow sync pending", "milestone", pair[0])
				}
			}
		}
	}
}
func (a api) syncEscrow(ctx context.Context, mid, from int64) error {
	e, err := getEscrow(ctx, a.pool, mid, false)
	if err != nil {
		return err
	}
	head, err := height(ctx, e.Chain)
	if err != nil || from >= head {
		return err
	}
	to := min(head-1, from+999)
	url, _ := rpcURLForChain(e.Chain)
	var logs []chainLog
	if err = rpc(ctx, url, "eth_getLogs", []any{gin.H{"address": e.Contract, "fromBlock": fmt.Sprintf("0x%x", from), "toBlock": fmt.Sprintf("0x%x", to), "topics": []any{nil, e.ID}}}, &logs); err != nil {
		return err
	}
	for _, l := range logs {
		if len(l.Topics) < 2 || l.Removed {
			continue
		}
		for action, label := range labels {
			if l.Topics[0] != keccak([]byte("Escrow"+label+"(bytes32,address,address,uint256,bytes32)")) {
				continue
			}
			r, er := verifyTxReceipt(ctx, url, l.TransactionHash)
			if er != nil || r == nil {
				return mismatch
			}
			if er = a.applyEvent(ctx, e, r, action, l.TransactionHash, head); er != nil {
				return er
			}
		}
	}
	_, err = a.pool.ExecContext(ctx, "UPDATE milestone_escrows SET next_block=GREATEST($1,next_block) WHERE milestone_id=$2", to+1, mid)
	return err
}
