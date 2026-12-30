package main

import (
	"strings"

	"github.com/gin-gonic/gin"
)

func (a api) getMyWallet(c *gin.Context) {
	var wallet string
	if failed(c, a.pool.QueryRowContext(c.Request.Context(), `SELECT wallet_address FROM users WHERE id = $1`, user(c).ID).Scan(&wallet)) {
		return
	}
	c.JSON(200, gin.H{"wallet_address": strings.ToLower(strings.TrimSpace(wallet))})
}

func (a api) saveMyWallet(c *gin.Context) {
	var in struct {
		WalletAddress string `json:"wallet_address"`
	}
	if !bind(c, &in) {
		return
	}
	wallet := strings.ToLower(strings.TrimSpace(in.WalletAddress))
	if wallet != "" && !evmAddrRe.MatchString(wallet) {
		fail(c, 400, "Format alamat wallet tidak valid (harus 0x + 40 karakter hex).")
		return
	}
	if _, err := a.pool.ExecContext(
		c.Request.Context(),
		`UPDATE users SET wallet_address = $1 WHERE id = $2`,
		wallet, user(c).ID,
	); failed(c, err) {
		return
	}
	c.JSON(200, gin.H{"wallet_address": wallet})
}
