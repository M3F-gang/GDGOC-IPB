-- +goose Up
ALTER TABLE projects
  ADD COLUMN category VARCHAR(40) NOT NULL DEFAULT 'Company Profile',
  ADD COLUMN scope VARCHAR(2000) NOT NULL DEFAULT '',
  ADD COLUMN budget BIGINT NOT NULL DEFAULT 0 CHECK (budget >= 0),
  ADD COLUMN deadline VARCHAR(60) NOT NULL DEFAULT 'Menyesuaikan',
  ADD COLUMN revision_quota INT NOT NULL DEFAULT 2 CHECK (revision_quota >= 0),
  ADD COLUMN revisions_used INT NOT NULL DEFAULT 0 CHECK (revisions_used >= 0),
  ADD COLUMN agreement_version VARCHAR(20) NOT NULL DEFAULT 'v1.0',
  ADD COLUMN created_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

CREATE TABLE project_clauses (
  id BIGSERIAL PRIMARY KEY,
  project_id BIGINT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  code VARCHAR(24) NOT NULL,
  title VARCHAR(120) NOT NULL,
  detail VARCHAR(1000) NOT NULL
);
CREATE INDEX project_clauses_by_project_idx ON project_clauses (project_id, id);

CREATE TABLE project_milestones (
  id BIGSERIAL PRIMARY KEY,
  project_id BIGINT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  title VARCHAR(160) NOT NULL,
  deliverable VARCHAR(500) NOT NULL DEFAULT '',
  criteria VARCHAR(500) NOT NULL DEFAULT '',
  amount BIGINT NOT NULL DEFAULT 0 CHECK (amount >= 0),
  due_date VARCHAR(60) NOT NULL DEFAULT 'Menyesuaikan',
  status VARCHAR(32) NOT NULL DEFAULT 'Menunggu pendanaan',
  evidence_url VARCHAR(2048) NOT NULL DEFAULT '',
  evidence_note VARCHAR(1000) NOT NULL DEFAULT '',
  client_feedback VARCHAR(1000) NOT NULL DEFAULT ''
);
CREATE INDEX project_milestones_by_project_idx ON project_milestones (project_id, id);

CREATE TABLE project_events (
  id BIGSERIAL PRIMARY KEY,
  project_id BIGINT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  version VARCHAR(20) NOT NULL DEFAULT 'v1.0',
  actor VARCHAR(24) NOT NULL,
  action VARCHAR(600) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX project_events_by_project_idx ON project_events (project_id, id);

-- +goose Down
DROP TABLE IF EXISTS project_events, project_milestones, project_clauses;
ALTER TABLE projects
  DROP COLUMN IF EXISTS created_at,
  DROP COLUMN IF EXISTS agreement_version,
  DROP COLUMN IF EXISTS revisions_used,
  DROP COLUMN IF EXISTS revision_quota,
  DROP COLUMN IF EXISTS deadline,
  DROP COLUMN IF EXISTS budget,
  DROP COLUMN IF EXISTS scope,
  DROP COLUMN IF EXISTS category;
