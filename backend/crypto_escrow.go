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
)

const (
	chainBaseSepolia int64 = 84532
	chainPolygonAmoy int64 = 80002
)

var (
	txHashRe  = regexp.MustCompile(`^0x[0-9a-fA-F]{64}$`)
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
	Logs            []chainLog `json:"logs"`
	Status          string     `json:"status"`
	TransactionHash string     `json:"transactionHash"`
	From            string     `json:"from"`
	To              string     `json:"to"`
	BlockNumber     string     `json:"blockNumber"`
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
