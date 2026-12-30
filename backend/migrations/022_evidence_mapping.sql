-- +goose Up
ALTER TABLE milestone_evidence ADD COLUMN storage_path TEXT, ADD COLUMN mime_type TEXT;
CREATE TABLE evidence_reports (
 id BIGSERIAL PRIMARY KEY, evidence_id BIGINT NOT NULL REFERENCES milestone_evidence,
 agreement_id BIGINT NOT NULL REFERENCES project_agreements, report JSONB NOT NULL,
 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
-- +goose Down
DROP TABLE evidence_reports;
ALTER TABLE milestone_evidence DROP COLUMN storage_path,DROP COLUMN mime_type;
