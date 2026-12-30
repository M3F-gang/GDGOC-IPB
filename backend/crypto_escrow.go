package main

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"os"
	"regexp"
	"strings"
	"time"

	"github.com/gin-gonic/gin"
)

const (
	chainBaseSepolia int64 = 84532
	chainPolygonAmoy int64 = 80002
)

var (
	txHashRe = regexp.MustCompile(`^0x[0-9a-fA-F]{64}$`)
	evmAddrRe = regexp.MustCompile(`^0x[0-9a-fA-F]{40}$`)
)

func rpcURLForChain(chainID int64) (string, bool) {
	switch chainID {
	case chainBaseSepolia:
		if v := strings.TrimSpace(os.Getenv("BASE_SEPOLIA_RPC_URL")); v != "" {
			return v, true
		}
		return "https://sepolia.base.org", true
	case chainPolygonAmoy:
		if v := strings.TrimSpace(os.Getenv("POLYGON_AMOY_RPC_URL")); v != "" {
			return v, true
		}
		return "https://rpc-amoy.polygon.technology", true
	default:
		return "", false
	}
}

type rpcReceiptResult struct {
	Status          string `json:"status"`
	TransactionHash string `json:"transactionHash"`
	From            string `json:"from"`
	To              string `json:"to"`
	BlockNumber     string `json:"blockNumber"`
}

var verifyTxReceipt = fetchTxReceipt

func fetchTxReceipt(ctx context.Context, rpcURL, txHash string) (*rpcReceiptResult, error) {
	payload, err := json.Marshal(map[string]any{
		"jsonrpc": "2.0",
		"method":  "eth_getTransactionReceipt",
		"params":  []string{txHash},
		"id":      1,
	})
	if err != nil {
		return nil, err
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, rpcURL, bytes.NewReader(payload))
	if err != nil {
		return nil, err
	}
	req.Header.Set("Content-Type", "application/json")

	client := &http.Client{Timeout: 12 * time.Second}
	resp, err := client.Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("rpc status %d", resp.StatusCode)
	}

	var out struct {
		Result *rpcReceiptResult `json:"result"`
		Error  *struct {
			Message string `json:"message"`
		} `json:"error"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&out); err != nil {
		return nil, err
	}
	if out.Error != nil {
		return nil, errors.New(out.Error.Message)
	}
	return out.Result, nil
}

func (a api) verifyMilestoneTx(c *gin.Context) {
	var in struct {
		TxHash        string `json:"tx_hash" binding:"required"`
		WalletAddress string `json:"wallet_address"`
		ChainID       int64  `json:"chain_id" binding:"required"`
		Action        string `json:"action" binding:"required"` // "fund" or "release"
	}
	if !bind(c, &in) {
		return
	}
	txHash := strings.ToLower(strings.TrimSpace(in.TxHash))
	wallet := strings.ToLower(strings.TrimSpace(in.WalletAddress))
	action := strings.ToLower(strings.TrimSpace(in.Action))

	if !txHashRe.MatchString(txHash) {
		fail(c, 400, "Format tx_hash tidak valid (harus 0x + 64 hex).")
		return
	}
	if wallet != "" && !evmAddrRe.MatchString(wallet) {
		fail(c, 400, "Format wallet_address tidak valid (harus 0x + 40 hex).")
		return
	}
	if action != "fund" && action != "release" {
		fail(c, 400, "Action harus 'fund' atau 'release'.")
		return
	}
	rpcURL, ok := rpcURLForChain(in.ChainID)
	if !ok {
		fail(c, 400, "Chain tidak didukung. Gunakan Base Sepolia (84532) atau Polygon Amoy (80002).")
		return
	}

	ctx := c.Request.Context()
	receipt, err := verifyTxReceipt(ctx, rpcURL, txHash)
	if err != nil {
		fail(c, 502, "Gagal memverifikasi transaksi ke RPC blockchain.")
		return
	}
	if receipt == nil {
		fail(c, 409, "Transaksi belum ditemukan atau masih menunggu konfirmasi on-chain.")
		return
	}
	if strings.ToLower(receipt.Status) != "0x1" {
		fail(c, 409, "Transaksi on-chain gagal (reverted).")
		return
	}
	if wallet != "" && receipt.From != "" && strings.ToLower(receipt.From) != wallet {
		fail(c, 409, "Alamat pengirim transaksi tidak sesuai wallet_address yang dikirim.")
		return
	}
	if wallet == "" {
		wallet = strings.ToLower(receipt.From)
	}

	tx, err := a.pool.BeginTx(ctx, nil)
	if failed(c, err) {
		return
	}
	defer tx.Rollback()

	msID, title, status, amount, version, loaded := a.loadMilestoneForUpdate(c, tx)
	if !loaded {
		return
	}

	nextStatus := ""
	eventMsg := ""
	if action == "fund" {
		if status != "Menunggu pendanaan" {
			fail(c, 409, "Milestone ini tidak dalam status menunggu pendanaan.")
			return
		}
		nextStatus = "Didanai (simulasi)"
		eventMsg = fmt.Sprintf("Pendanaan terverifikasi on-chain (%s, chain %d, tx %s) untuk %s.", formatRupiahSimple(amount), in.ChainID, txHash[:12]+"...", title)
	} else {
		if status != "Menunggu tinjauan" {
			fail(c, 409, "Milestone hanya dapat dilepas saat menunggu tinjauan.")
			return
		}
		nextStatus = "Disetujui"
		eventMsg = fmt.Sprintf("Pelepasan dana terverifikasi on-chain (%s, chain %d, tx %s) untuk %s.", formatRupiahSimple(amount), in.ChainID, txHash[:12]+"...", title)
	}

	if _, err = tx.ExecContext(
		ctx,
		`UPDATE project_milestones
		 SET status = $1, tx_hash = $2, wallet_address = $3, chain_id = $4, tx_verified_at = NOW()
		 WHERE id = $5 AND project_id = $6`,
		nextStatus, txHash, wallet, in.ChainID, msID, project(c).ID,
	); err != nil {
		if duplicate(err) {
			fail(c, 409, "tx_hash ini sudah pernah digunakan pada milestone lain.")
			return
		}
		failed(c, err)
		return
	}
	if _, err = tx.ExecContext(
		ctx,
		`INSERT INTO project_events (project_id, version, actor, action) VALUES ($1, $2, 'Klien', $3)`,
		project(c).ID, version, eventMsg,
	); failed(c, err) {
		return
	}
	if failed(c, tx.Commit()) {
		return
	}

	c.JSON(200, gin.H{
		"id":             msID,
		"status":         nextStatus,
		"tx_hash":        txHash,
		"wallet_address": wallet,
		"chain_id":       in.ChainID,
		"block_number":   receipt.BlockNumber,
	})
}
