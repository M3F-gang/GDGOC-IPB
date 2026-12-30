package main

import (
	"crypto/rand"
	"encoding/hex"
	"fmt"
	"github.com/decred/dcrd/dcrec/secp256k1/v4/ecdsa"
	"github.com/gin-gonic/gin"
	"golang.org/x/crypto/sha3"
	"net/url"
	"os"
	"strings"
	"time"
)

func keccak(data []byte) string {
	h := sha3.NewLegacyKeccak256()
	h.Write(data)
	return "0x" + hex.EncodeToString(h.Sum(nil))
}
func checksum(address string) string {
	chars := []byte(strings.ToLower(address[2:]))
	hash := keccak(chars)[2:]
	for i, c := range chars {
		if c >= 'a' && hash[i] >= '8' {
			chars[i] -= 32
		}
	}
	return "0x" + string(chars)
}
func signedBy(msg, sig, address string) bool {
	raw, err := hex.DecodeString(strings.TrimPrefix(sig, "0x"))
	if err != nil || len(raw) != 65 {
		return false
	}
	v := raw[64]
	if v < 2 {
		v += 27
	}
	if v != 27 && v != 28 {
		return false
	}
	hash, _ := hex.DecodeString(keccak([]byte(fmt.Sprintf("\x19Ethereum Signed Message:\n%d%s", len(msg), msg)))[2:])
	pub, _, err := ecdsa.RecoverCompact(append([]byte{v}, raw[:64]...), hash)
	return err == nil && strings.EqualFold("0x"+keccak(pub.SerializeUncompressed()[1:])[26:], address)
}
func (a api) walletChallenge(c *gin.Context) {
	var in struct {
		Address string `json:"wallet_address"`
		Chain   int64  `json:"chain_id"`
	}
	if !bind(c, &in) {
		return
	}
	if _, ok := rpcURLForChain(in.Chain); !ok || !evmAddrRe.MatchString(in.Address) {
		fail(c, 400, "Wallet atau jaringan tidak valid.")
		return
	}
	origin := c.GetHeader("Origin")
	if origin == "" {
		origin = "http://" + c.Request.Host
	}
	u, err := url.Parse(origin)
	if err != nil || u.Host == "" || u.User != nil || u.Path != "" || u.RawQuery != "" || u.Fragment != "" || (u.Scheme != "https" && u.Scheme != "http") || (os.Getenv("APP_ORIGIN") != "" && origin != os.Getenv("APP_ORIGIN")) {
		fail(c, 400, "Origin tidak valid.")
		return
	}
	now := time.Now().UTC()
	expiry := now.Add(5 * time.Minute)
	msg := fmt.Sprintf("%s wants you to sign in with your Ethereum account:\n%s\n\nHubungkan wallet ke akun TrustBridge #%d.\n\nURI: %s\nVersion: 1\nChain ID: %d\nNonce: %s\nIssued At: %s\nExpiration Time: %s", u.Host, checksum(in.Address), user(c).ID, origin, in.Chain, rand.Text(), now.Format(time.RFC3339), expiry.Format(time.RFC3339))
	token, _ := c.Cookie(cookie)
	_, err = a.pool.ExecContext(c.Request.Context(), `INSERT INTO wallet_challenges(user_id,address,message,session_digest,expires_at) VALUES($1,$2,$3,$4,$5)
 ON CONFLICT(user_id) DO UPDATE SET address=excluded.address,message=excluded.message,session_digest=excluded.session_digest,expires_at=excluded.expires_at`, user(c).ID, strings.ToLower(in.Address), msg, digest(token), expiry)
	if !failed(c, err) {
		c.JSON(200, gin.H{"message": msg})
	}
}
func (a api) getMyWallet(c *gin.Context) {
	var wallet string
	var verified bool
	if !failed(c, a.pool.QueryRowContext(c.Request.Context(), "SELECT wallet_address,wallet_verified_at IS NOT NULL FROM users WHERE id=$1", user(c).ID).Scan(&wallet, &verified)) {
		c.JSON(200, gin.H{"wallet_address": wallet, "verified": verified})
	}
}
func (a api) saveMyWallet(c *gin.Context) {
	var in struct {
		Address   *string `json:"wallet_address" binding:"required"`
		Signature string  `json:"signature"`
	}
	if !bind(c, &in) {
		return
	}
	ctx := c.Request.Context()
	id := user(c).ID
	address := strings.ToLower(*in.Address)
	if address != "" && !evmAddrRe.MatchString(address) {
		fail(c, 400, "Alamat tidak valid.")
		return
	}
	tx, err := a.pool.BeginTx(ctx, nil)
	if failed(c, err) {
		return
	}
	defer tx.Rollback()
	if address != "" {
		var msg string
		token, _ := c.Cookie(cookie)
		err = tx.QueryRowContext(ctx, `DELETE FROM wallet_challenges WHERE user_id=$1 AND address=$2 AND session_digest=$3 AND expires_at>NOW() RETURNING message`, id, address, digest(token)).Scan(&msg)
		if err != nil || !signedBy(msg, in.Signature, address) {
			fail(c, 403, "Verifikasi wallet gagal. Minta tanda tangan baru.")
			return
		}
	} else if _, err = tx.ExecContext(ctx, "DELETE FROM wallet_challenges WHERE user_id=$1", id); failed(c, err) {
		return
	}
	_, err = tx.ExecContext(ctx, `UPDATE users SET wallet_address=$1,wallet_verified_at=CASE WHEN $1::varchar(42)='' THEN NULL ELSE NOW() END WHERE id=$2`, address, id)
	if duplicate(err) {
		fail(c, 409, "Wallet sudah terhubung ke akun lain.")
		return
	}
	if !failed(c, err) && !failed(c, tx.Commit()) {
		a.getMyWallet(c)
	}
}
