package main

import (
	"database/sql"
	"errors"
	"net/url"
	"strings"
	"unicode/utf8"

	"github.com/gin-gonic/gin"
	"trustbridge/db"
)

func (a api) me(c *gin.Context) {
	u := user(c)
	if u.Role != "Freelancer" {
		c.JSON(200, u)
		return
	}
	profile, err := a.q.FreelancerProfileFor(c.Request.Context(), u.ID)
	if errors.Is(err, sql.ErrNoRows) {
		c.JSON(200, u)
		return
	}
	if !failed(c, err) {
		c.JSON(200, struct {
			db.ProfileRow
			Freelancer db.FreelancerProfile `json:"freelancer"`
		}{u, profile})
	}
}

func (a api) requireCompleteProfile(c *gin.Context) {
	u := user(c)
	if u.Role != "Freelancer" {
		return
	}
	_, err := a.q.FreelancerProfileFor(c.Request.Context(), u.ID)
	if errors.Is(err, sql.ErrNoRows) {
		fail(c, 403, "Lengkapi profil freelancer sebelum mengakses proyek.")
		return
	}
	failed(c, err)
}

func (a api) saveFreelancerProfile(c *gin.Context) {
	u := user(c)
	if u.Role != "Freelancer" {
		fail(c, 403, "Khusus freelancer.")
		return
	}
	var in db.SaveFreelancerProfileParams
	if !bind(c, &in) {
		return
	}
	in.UserID = u.ID
	in.DisplayName = strings.TrimSpace(in.DisplayName)
	if in.DisplayName == "" {
		in.DisplayName = u.Name
	}
	in.Skills = strings.TrimSpace(in.Skills)
	in.Description = strings.TrimSpace(in.Description)
	in.PortfolioUrl = strings.TrimSpace(in.PortfolioUrl)
	switch {
	case utf8.RuneCountInString(in.DisplayName) > 32:
		fail(c, 400, "Nama maksimal 32 karakter.")
	case in.Skills == "" || utf8.RuneCountInString(in.Skills) > 160:
		fail(c, 400, "Isi keahlian Anda, maksimal 160 karakter.")
	case in.Rate == 0:
		fail(c, 400, "Tarif harus lebih dari Rp0.")
	case utf8.RuneCountInString(in.Description) < 20 || utf8.RuneCountInString(in.Description) > 1000:
		fail(c, 400, "Tuliskan deskripsi jasa sepanjang 20 sampai 1.000 karakter.")
	case !validPortfolio(in.PortfolioUrl):
		fail(c, 400, "Masukkan tautan portofolio lengkap yang diawali https:// atau http://.")
	default:
		if !failed(c, a.q.SaveFreelancerProfile(c.Request.Context(), in)) {
			c.Status(204)
		}
	}
}

func validPortfolio(raw string) bool {
	link, err := url.Parse(raw)
	return err == nil && len(raw) <= 2048 && (link.Scheme == "https" || link.Scheme == "http") &&
		link.User == nil && link.Hostname() != "" && !strings.ContainsAny(raw, " \t\r\n")
}
