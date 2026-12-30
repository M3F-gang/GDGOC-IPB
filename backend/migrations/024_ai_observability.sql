-- +goose Up
CREATE TABLE report_consents (
 user_id BIGINT NOT NULL REFERENCES users ON DELETE CASCADE, agreement_id BIGINT NOT NULL REFERENCES project_agreements,
 purpose TEXT NOT NULL, PRIMARY KEY(user_id,agreement_id,purpose)
);
CREATE TABLE ai_runs (
 id BIGSERIAL PRIMARY KEY, agent TEXT NOT NULL, project_id BIGINT NOT NULL REFERENCES projects,
 milestone_id BIGINT REFERENCES project_milestones, agreement_id BIGINT REFERENCES project_agreements,
 source_id BIGINT NOT NULL, actor_id BIGINT, model TEXT NOT NULL DEFAULT '',
 state TEXT NOT NULL, attempts INT NOT NULL DEFAULT 0, progress INT NOT NULL DEFAULT 0,
 error_code TEXT NOT NULL DEFAULT '', available_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), finished_at TIMESTAMPTZ,
 UNIQUE(agent,source_id)
);
CREATE TABLE ai_run_steps (
 id BIGSERIAL PRIMARY KEY, run_id BIGINT NOT NULL REFERENCES ai_runs,
 attempt INT NOT NULL, name TEXT NOT NULL, state TEXT NOT NULL,
 ref TEXT NOT NULL DEFAULT '', duration_ms BIGINT NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX ai_step_order ON ai_run_steps(run_id,id);
CREATE INDEX ai_queue ON ai_runs(state,available_at);
-- +goose StatementBegin
CREATE FUNCTION schedule_review() RETURNS TRIGGER LANGUAGE plpgsql AS $$
DECLARE
 ag bigint;
 kind text;
 actor bigint;
BEGIN
 SELECT COALESCE((SELECT agreement_id FROM milestone_escrows WHERE milestone_id=NEW.milestone_id),
   (SELECT id FROM project_agreements WHERE project_id=NEW.project_id AND state='active' ORDER BY id DESC LIMIT 1)) INTO ag;
 IF ag IS NULL THEN RETURN NEW; END IF;
 IF TG_TABLE_NAME='milestone_evidence' THEN
   actor:=NEW.user_id; kind:='evidence_mapper';
 ELSE
   actor:=NEW.opened_by; kind:='dispute_summarizer';
 END IF;
 INSERT INTO ai_runs(agent,project_id,milestone_id,agreement_id,source_id,actor_id,state)
 VALUES(kind,NEW.project_id,NEW.milestone_id,ag,NEW.id,actor,'waiting_consent');
 RETURN NEW;
END $$;
-- +goose StatementEnd
CREATE TRIGGER schedule_evidence AFTER INSERT ON milestone_evidence FOR EACH ROW EXECUTE FUNCTION schedule_review();
CREATE TRIGGER schedule_dispute AFTER INSERT ON project_disputes FOR EACH ROW EXECUTE FUNCTION schedule_review();
CREATE VIEW review_access AS
 SELECT r.id, p.owner_id, m.assigned_freelancer_id,
 (ag.state='active' OR EXISTS(SELECT 1 FROM milestone_escrows e WHERE e.milestone_id=m.id AND e.agreement_id=ag.id))
 AND (CASE WHEN r.agent='evidence_mapper' THEN r.source_id=(SELECT max(id) FROM milestone_evidence WHERE milestone_id=m.id)
 ELSE EXISTS(SELECT 1 FROM project_disputes d WHERE d.id=r.source_id AND d.state <> 'resolved') END) AS current_source,
 (SELECT COUNT(*)=2 FROM report_consents c WHERE c.agreement_id=ag.id AND c.purpose=r.agent AND c.user_id IN(p.owner_id,m.assigned_freelancer_id)) AS consented
 FROM ai_runs r JOIN project_milestones m ON m.id=r.milestone_id JOIN projects p ON p.id=m.project_id JOIN project_agreements ag ON ag.id=r.agreement_id;
-- +goose Down
DROP VIEW review_access;
DROP TRIGGER schedule_evidence ON milestone_evidence;
DROP TRIGGER schedule_dispute ON project_disputes;
DROP FUNCTION schedule_review();
DROP TABLE ai_run_steps,ai_runs,report_consents;
