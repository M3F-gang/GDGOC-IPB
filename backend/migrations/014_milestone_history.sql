-- +goose Up
CREATE TABLE milestone_evidence (
  id BIGSERIAL PRIMARY KEY,
  project_id BIGINT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  milestone_id BIGINT NOT NULL REFERENCES project_milestones(id) ON DELETE CASCADE,
  user_id BIGINT NULL REFERENCES users(id),
  evidence_url VARCHAR(2048) NOT NULL,
  evidence_note VARCHAR(1000) NOT NULL,
  created_at TIMESTAMPTZ NULL
);
CREATE INDEX idx_milestone_evidence_proj_ms_id ON milestone_evidence (project_id, milestone_id, id);

INSERT INTO milestone_evidence (project_id, milestone_id, user_id, evidence_url, evidence_note, created_at)
SELECT project_id, id, NULL, evidence_url, evidence_note, NULL
FROM project_milestones
WHERE evidence_url <> '';

CREATE TABLE milestone_revision_requests (
  id BIGSERIAL PRIMARY KEY,
  project_id BIGINT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  milestone_id BIGINT NOT NULL REFERENCES project_milestones(id) ON DELETE CASCADE,
  requested_by BIGINT NOT NULL REFERENCES users(id),
  note VARCHAR(1000) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_milestone_revision_requests_proj_ms_id ON milestone_revision_requests (project_id, milestone_id, id);

-- +goose Down
DROP TABLE IF EXISTS milestone_revision_requests, milestone_evidence;
