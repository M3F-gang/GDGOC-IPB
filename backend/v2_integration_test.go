package main

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"trustbridge/internal/ai"
)

type fakeReviewer struct{ testAgent }

func (f *fakeReviewer) Report(ctx context.Context, kind string, names []string, read ai.Read, _ *ai.Attachment, check func() error) (string, error) {
	for _, n := range names {
		if _, err := read(n); err != nil {
			return "", err
		}
	}
	if kind == mapper {
		return `{"items":[{"criterion_id":"K1","status":"insufficient","text":"Bukti kurang","refs":["E1"]}]}`, check()
	}
	return `{"items":[{"category":"timeline","text":"Pengajuan sengketa","refs":["D1"]}]}`, check()
}
func TestV2Integration(t *testing.T) {
	a := fixtureAPI(t, &fakeReviewer{})
	ctx := t.Context()
	h := a.handler()
	exec := func(q string) {
		if _, er := a.pool.Exec(q); er != nil {
			t.Fatal(er)
		}
	}
	exec(`UPDATE projects SET owner_id=1 WHERE id=1;
 UPDATE users SET wallet_verified_at=NOW(),wallet_address='0x'||repeat(id::text,40) WHERE id in(1,2);
 INSERT INTO escrow_contracts(chain_id,address,token,mediator,deployment_block) VALUES (84532,'0x'||repeat('a',40),'0x'||repeat('b',40),'0x'||repeat('c',40),1);
 INSERT INTO project_milestones(id,project_id,title,criteria,assigned_freelancer_id,amount) VALUES (11,1,'Desain','Menu',2,160000);
 INSERT INTO project_agreements(project_id,version_number,snapshot,state,created_by) VALUES (1,1,'{"idr_per_musdc":16000,"milestones":[{"id":11,"criteria":"Menu","freelancer_id":2}]}','active',1);
 INSERT INTO agreement_signatures(agreement_id,user_id) VALUES(1,1),(1,2)`)
	call := func(actor, method, path, body string, want int) string {
		req := httptest.NewRequest(method, "/api/projects/1/"+path, strings.NewReader(body))
		req.Header.Set("Content-Type", "application/json")
		req.AddCookie(&http.Cookie{Name: cookie, Value: actor})
		w := httptest.NewRecorder()
		h.ServeHTTP(w, req)
		if w.Code != want {
			t.Fatalf("%s %d %s", path, w.Code, w.Body.String())
		}
		return w.Body.String()
	}
	const base = "milestones/11/"
	call("1", "POST", base+"escrow", `{"chain_id":84532}`, 200)
	call("1", "POST", base+"fund", "{}", 409)
	event := func(action string) {
		e, err := getEscrow(ctx, a.pool, 11, false)
		if err != nil {
			t.Fatal(err)
		}
		hash := keccak([]byte(action))
		r := &rpcReceiptResult{Status: "0x1", TransactionHash: hash, To: e.Contract, From: e.Client, BlockNumber: "0x2"}
		if e.State == "disputed" {
			r.From = e.Mediator
		}
		l := chainLog{Address: e.Contract, Topics: []string{keccak([]byte("Escrow" + labels[action] + "(bytes32,address,address,uint256,bytes32)")), e.ID, "0x" + word(e.Client), "0x" + word(e.Freelancer)}, TransactionHash: hash, LogIndex: "0x1"}
		r.Logs = []chainLog{l}
		if a.applyEvent(ctx, e, r, action, hash, 3) == nil {
			t.Fatal("accepted missing amount")
		}
		r.Logs[0].Data = fmt.Sprintf("0x%064x%s", e.Units, word(e.Hash))
		for range 2 {
			if err = a.applyEvent(ctx, e, r, action, hash, 3); err != nil {
				t.Fatal(err)
			}
		}
	}
	event("fund")
	exec("INSERT INTO milestone_evidence(project_id,milestone_id,user_id,evidence_url,evidence_note,created_at) VALUES(1,11,2,'https://example.test','Catatan',NOW())")
	for _, purpose := range []string{mapper, summarizer} {
		if purpose == summarizer {
			event("dispute")
		}
		for _, who := range []string{"1", "2"} {
			call(who, "PUT", "ai-consent", fmt.Sprintf(`{"accepted":true,"purpose":"%s","agreement_id":1}`, purpose), 204)
		}
		if err := a.processReview(ctx); err != nil {
			t.Fatal(err)
		}
		var state string
		if err := a.pool.QueryRow("SELECT state FROM ai_runs WHERE agent=$1", purpose).Scan(&state); err != nil || state != "completed" {
			t.Fatal(purpose, state, err)
		}
	}
	if data := call("2", "GET", base+"evidence-reports", "", 200); !json.Valid([]byte(data)) || !strings.Contains(data, "Bukti kurang") {
		t.Fatal(data)
	}
	call("1", "GET", base+"escrow", "", 200)
	event("refund")
}
func TestRejectVerdict(t *testing.T) {
	s := sources{Refs: map[string]string{"D1": "case"}}
	for _, v := range []string{`{"items":[{"category":"timeline","text":"Pelanggan menang","refs":["D1"]}]}`, `{"items":[{"category":"timeline","text":"Klaim","refs":["D9"]}]}`} {
		if _, err := s.validate(summarizer, v); err == nil {
			t.Fatal(v)
		}
	}
}
