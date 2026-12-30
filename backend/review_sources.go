package main

import (
	"context"
	"encoding/json"
	"fmt"
	"io"
	"regexp"
	"strings"
	"time"
	"trustbridge/internal/ai"
)

type reviewJob struct {
	ID, PID, Mid, Source, Agreement int64
	Agent                           string
	Attempt                         int
}
type reportItem struct {
	Text      string   `json:"text"`
	Refs      []string `json:"refs"`
	Criterion string   `json:"criterion_id,omitempty"`
	Status    string   `json:"status,omitempty"`
	Category  string   `json:"category,omitempty"`
}
type sources struct {
	Criteria map[string]string
	Refs     map[string]string
	Tools    map[string]map[string]string
	File     ai.Attachment
	FileID   string
}

func (a api) sources(ctx context.Context, j reviewJob) (sources, error) {
	s := sources{Criteria: map[string]string{}, Refs: map[string]string{}, Tools: map[string]map[string]string{}}
	var raw []byte
	var snap agreementSnapshot
	var owner, freelancer int64
	var names []string
	err := a.pool.QueryRowContext(ctx, `SELECT ag.snapshot,p.owner_id,m.assigned_freelancer_id,ARRAY(SELECT u.name FROM members x JOIN users u ON u.id=x.user_id WHERE x.project_id=p.id)
 FROM project_agreements ag JOIN projects p ON p.id=ag.project_id JOIN project_milestones m ON m.project_id=p.id WHERE ag.id=$1 AND m.id=$2 AND p.id=$3`, j.Agreement, j.Mid, j.PID).Scan(&raw, &owner, &freelancer, &names)
	if err != nil {
		return s, err
	}
	if json.Unmarshal(raw, &snap) != nil {
		return s, ai.ErrInvalid
	}
	add := func(tool, key, text string) {
		if s.Tools[tool] == nil {
			s.Tools[tool] = map[string]string{}
		}
		v := redactPatch(text, names)
		s.Tools[tool][key] = v
		s.Refs[key] = v
	}
	criteria, evidence, revision := "get_milestone_criteria", "get_milestone_evidence", "get_revision_history"
	if j.Agent == summarizer {
		criteria = "get_signed_agreement"
		evidence = "get_dispute_evidence"
		revision = evidence
	}
	for _, m := range snap.Milestones {
		if m.ID == j.Mid && m.FreelancerID == freelancer {
			text := m.Criteria
			if strings.TrimSpace(text) == "" {
				text = m.Deliverable
			}
			if strings.TrimSpace(text) == "" {
				text = m.Title
			}
			for _, line := range strings.FieldsFunc(text, func(c rune) bool { return c == '\n' || c == ';' }) {
				if line = strings.TrimSpace(line); line != "" {
					id := fmt.Sprintf("K%d", len(s.Criteria)+1)
					s.Criteria[id] = line
					add(criteria, id, line)
				}
			}
		}
	}
	if len(s.Criteria) == 0 {
		return s, errAgreement
	}
	for _, c := range snap.Clauses {
		add(criteria, "clause-"+c.Code, c.Title+" "+c.Detail)
	}
	var limit time.Time
	if j.Agent == summarizer {
		var reason string
		if err = a.pool.QueryRowContext(ctx, "SELECT reason,created_at FROM project_disputes WHERE id=$1 AND milestone_id=$2", j.Source, j.Mid).Scan(&reason, &limit); err != nil {
			return s, err
		}
		add("get_dispute_context", fmt.Sprint("D", j.Source), reason)
	} else if err = a.pool.QueryRowContext(ctx, "SELECT created_at FROM milestone_evidence WHERE id=$1 AND milestone_id=$2", j.Source, j.Mid).Scan(&limit); err != nil {
		return s, err
	}
	rows, err := a.pool.QueryContext(ctx, `SELECT id,evidence_note,COALESCE(storage_path,''),COALESCE(mime_type,''),created_at FROM milestone_evidence WHERE milestone_id=$1 AND user_id=$2 AND created_at<=$3 ORDER BY id DESC LIMIT 15`, j.Mid, freelancer, limit)
	if err != nil {
		return s, err
	}
	defer rows.Close()
	for rows.Next() {
		var id int64
		var note, path, mime string
		var date time.Time
		if err = rows.Scan(&id, &note, &path, &mime, &date); err != nil {
			return s, err
		}
		ref := fmt.Sprint("E", id)
		desc := "catatan saja"
		if path != "" && s.FileID == "" {
			if file, er := evidenceData(ctx, path, mime); er == nil {
				s.File = ai.Attachment{Mime: mime, Data: file}
				s.FileID = ref
				desc = "lampiran diperiksa: " + mime
			} else {
				desc = "lampiran tidak tersedia"
			}
		}
		add(evidence, ref, date.Format(time.RFC3339)+" "+desc+" "+note)
	}
	if err = rows.Err(); err != nil {
		return s, err
	}
	collect := func(tool, sql string, args ...any) error {
		rows, er := a.pool.QueryContext(ctx, sql, args...)
		if er != nil {
			return er
		}
		defer rows.Close()
		for rows.Next() {
			var key, text string
			if er = rows.Scan(&key, &text); er != nil {
				return er
			}
			add(tool, key, text)
		}
		return rows.Err()
	}
	if err = collect(revision, `SELECT 'R'||id,created_at::text||' '||note FROM milestone_revision_requests WHERE milestone_id=$1 AND created_at<=$2 ORDER BY id DESC LIMIT 20`, j.Mid, limit); err != nil {
		return s, err
	}
	if j.Agent == mapper {
		err = collect("get_repository_checkpoint", `SELECT 'C'||id,commit_hash||' '||left(changes_json::text,12000) FROM repository_checkpoints cp WHERE project_id=$1 AND milestone_id=$2 AND created_at<=$3 AND state='recorded' AND changes_json IS NOT NULL AND NOT EXISTS(SELECT 1 FROM members m WHERE m.project_id=cp.project_id AND NOT EXISTS(SELECT 1 FROM repository_ai_consents c WHERE c.project_id=m.project_id AND c.user_id=m.user_id)) ORDER BY id DESC LIMIT 3`, j.PID, j.Mid, limit)
	} else {
		err = collect("get_chat_timeline", `SELECT 'M'||id,created_at::text||(CASE WHEN sender_id=$2 THEN ' pelanggan: ' ELSE ' freelancer: ' END)||body FROM (SELECT * FROM messages WHERE project_id=$1 AND sender_id IN($2,$3) AND created_at<=$4 ORDER BY id DESC LIMIT 60) msgs ORDER BY id`, j.PID, owner, freelancer, limit)
	}
	return s, err
}

var verdict = regexp.MustCompile("(?i)menang|kalah|pemenang|bersalah|berhak (atas|menerima)|refund|release|cairkan|kembalikan dana|bayarkan|verdict|winner|harus membayar")

func (s sources) validate(kind, raw string) ([]byte, error) {
	var r struct {
		Items []reportItem `json:"items"`
	}
	dec := json.NewDecoder(strings.NewReader(raw))
	dec.DisallowUnknownFields()
	if dec.Decode(&r) != nil || dec.Decode(new(any)) != io.EOF || len(r.Items) == 0 || len(r.Items) > 100 {
		return nil, ai.ErrInvalid
	}
	seen := map[string]bool{}
	supported := 0
	for _, x := range r.Items {
		if strings.TrimSpace(x.Text) == "" || len(x.Text) > 2000 || verdict.MatchString(x.Text) {
			return nil, ai.ErrInvalid
		}
		proof := false
		for _, ref := range x.Refs {
			if _, ok := s.Refs[ref]; !ok {
				return nil, ai.ErrInvalid
			}
			if ref == s.FileID || strings.HasPrefix(ref, "C") {
				proof = true
			}
		}
		if kind == mapper {
			if seen[x.Criterion] || s.Criteria[x.Criterion] == "" || x.Category != "" {
				return nil, ai.ErrInvalid
			}
			seen[x.Criterion] = true
			switch x.Status {
			case "supported":
				if !proof {
					return nil, ai.ErrInvalid
				}
				supported++
			case "insufficient":
			case "partial", "conflicting":
				if len(x.Refs) == 0 {
					return nil, ai.ErrInvalid
				}
			default:
				return nil, ai.ErrInvalid
			}
		} else {
			if x.Status != "" || x.Criterion != "" || len(x.Refs) == 0 {
				return nil, ai.ErrInvalid
			}
			switch x.Category {
			case "timeline", "customer_claim", "freelancer_claim", "missing", "question":
			default:
				return nil, ai.ErrInvalid
			}
		}
	}
	if kind == mapper && len(seen) != len(s.Criteria) {
		return nil, ai.ErrInvalid
	}
	return json.Marshal(map[string]any{"items": r.Items, "criteria": s.Criteria, "supported": supported, "attachment": s.FileID})
}
