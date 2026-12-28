package ai

import (
	"context"
	"encoding/json"
	"errors"
	"regexp"
	"strings"
	"unicode"
	"unicode/utf8"
)

const (
	Agreement = "ambil_kesepakatan_aktif"
	Revisions = "ambil_riwayat_revisi"
	Rate      = "ambil_tarif"
	Calculate = "hitung_penawaran"
	Save      = "simpan_rekomendasi"

	Revision = "Revisi"
	Addition = "Pekerjaan Tambahan"
	Clarify  = "Perlu Klarifikasi"
)

var (
	ErrInvalid   = errors.New("invalid recommendation")
	ErrTool      = errors.New("invalid tool call")
	ErrTemporary = errors.New("provider unavailable")
)

type Read func(string) (json.RawMessage, error)
type Provider interface {
	Analyze(context.Context, string, Read) (string, error)
}
type Item struct {
	Request        string  `json:"request"`
	Classification string  `json:"classification"`
	Reason         string  `json:"reason"`
	Clause         *string `json:"clause_ref"`
}
type PricedItem struct {
	Item
	Price *int64 `json:"price_idr"`
}
type Recommendation struct {
	Version string       `json:"agreement_version"`
	Items   []PricedItem `json:"items"`
	Total   int64        `json:"total_additional_idr"`
	Status  string       `json:"status"`
}

var contacts = regexp.MustCompile(`(?i)https?://[^\s"]+|[\w.%+\-]+@[\w.\-]+\.[a-z]{2,}|\+?\d(?:[\s().-]*\d){7,}|@[\w.]+`)

func Mask(text string, names []string) string {
	text = contacts.ReplaceAllString(text, "[kontak]")
	for _, name := range names {
		if name = strings.TrimSpace(name); name != "" {
			text = regexp.MustCompile("(?i)\\b"+regexp.QuoteMeta(name)+"\\b").ReplaceAllString(text, "[anggota]")
		}
	}
	return text
}

// The model may describe work but never supplies a price or a project identifier.
func Validate(raw string, clauses map[string]bool, quotaLeft bool) ([]Item, error) {
	var reply struct {
		Items []Item `json:"items"`
	}
	decoder := json.NewDecoder(strings.NewReader(raw))
	decoder.DisallowUnknownFields()
	if !json.Valid([]byte(raw)) || decoder.Decode(&reply) != nil || len(reply.Items) < 1 || len(reply.Items) > 32 {
		return nil, ErrInvalid
	}
	seen := map[string]bool{}
	for i := range reply.Items {
		item := &reply.Items[i]
		item.Request = strings.TrimSpace(item.Request)
		item.Reason = strings.TrimSpace(item.Reason)
		key := strings.Map(func(r rune) rune {
			if unicode.IsSpace(r) || unicode.IsPunct(r) {
				return -1
			}
			return unicode.ToLower(r)
		}, item.Request)
		if key == "" || seen[key] || item.Reason == "" || utf8.RuneCountInString(item.Request) > 160 || utf8.RuneCountInString(item.Reason) > 500 {
			return nil, ErrInvalid
		}
		seen[key] = true
		switch item.Classification {
		case Revision, Addition, Clarify:
		default:
			return nil, ErrInvalid
		}
		if item.Clause == nil || !clauses[*item.Clause] {
			if item.Clause != nil || item.Classification != Clarify {
				item.Reason = "Klausul yang mendukung permintaan ini belum ditemukan."
			}
			item.Clause = nil
			item.Classification = Clarify
		} else if item.Classification == Revision && !quotaLeft {
			item.Classification = Clarify
			item.Reason = "Jatah revisi sudah habis. Sepakati biayanya dengan freelancer."
		}
	}
	return reply.Items, nil
}

func Quote(version string, rate uint32, items []Item) Recommendation {
	result := Recommendation{Version: version, Status: "menunggu_tinjauan"}
	for _, item := range items {
		var price *int64
		if item.Classification != Clarify {
			price = new(int64)
			if item.Classification == Addition {
				*price = int64(rate)
				result.Total += *price
			}
		}
		result.Items = append(result.Items, PricedItem{item, price})
	}
	return result
}
