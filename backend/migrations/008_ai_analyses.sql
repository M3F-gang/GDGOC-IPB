-- +goose Up
CREATE TABLE ai_consents (
  project_id BIGINT NOT NULL,
  user_id BIGINT NOT NULL,
  agreement_version VARCHAR(20) NOT NULL,
  PRIMARY KEY (project_id, user_id),
  FOREIGN KEY (project_id, user_id) REFERENCES members(project_id, user_id) ON DELETE CASCADE
);

ALTER TABLE analyses
  ADD COLUMN message_id BIGINT NULL REFERENCES messages(id) ON DELETE CASCADE,
  ADD COLUMN requested_by BIGINT NULL,
  ADD COLUMN freelancer_id BIGINT NULL,
  ADD COLUMN agreement_version VARCHAR(20) NOT NULL DEFAULT '',
  ADD COLUMN rate_idr BIGINT NOT NULL DEFAULT 0 CHECK (rate_idr >= 0),
  ADD COLUMN state VARCHAR(16) NOT NULL DEFAULT 'legacy',
  ADD COLUMN recommendation JSONB NULL,
  ADD COLUMN error_message VARCHAR(255) NOT NULL DEFAULT '',
  ADD COLUMN attempts INT NOT NULL DEFAULT 0,
  ADD COLUMN available_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  ADD COLUMN lease_until TIMESTAMPTZ NULL;

CREATE INDEX analyses_claim_job_idx ON analyses (state, available_at, id);
CREATE INDEX analyses_by_message_idx ON analyses (message_id, project_id, agreement_version, state);

CREATE TABLE ai_tool_calls (
  analysis_id BIGINT NOT NULL REFERENCES analyses(id) ON DELETE CASCADE,
  name VARCHAR(40) NOT NULL,
  position INT NOT NULL CHECK (position BETWEEN 1 AND 5),
  duration_ms INT NOT NULL,
  payload JSONB NOT NULL,
  PRIMARY KEY (analysis_id, name),
  UNIQUE (analysis_id, position)
);

-- +goose Down
DROP TABLE IF EXISTS ai_tool_calls;
DROP INDEX IF EXISTS analyses_by_message_idx;
DROP INDEX IF EXISTS analyses_claim_job_idx;
ALTER TABLE analyses
  DROP COLUMN IF EXISTS lease_until,
  DROP COLUMN IF EXISTS available_at,
  DROP COLUMN IF EXISTS attempts,
  DROP COLUMN IF EXISTS error_message,
  DROP COLUMN IF EXISTS recommendation,
  DROP COLUMN IF EXISTS state,
  DROP COLUMN IF EXISTS rate_idr,
  DROP COLUMN IF EXISTS agreement_version,
  DROP COLUMN IF EXISTS freelancer_id,
  DROP COLUMN IF EXISTS requested_by,
  DROP COLUMN IF EXISTS message_id;
DROP TABLE IF EXISTS ai_consents;
