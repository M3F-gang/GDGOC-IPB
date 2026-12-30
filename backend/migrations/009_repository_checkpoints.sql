-- +goose Up
CREATE TABLE project_repositories (
  project_id BIGINT PRIMARY KEY REFERENCES projects(id) ON DELETE CASCADE,
  host VARCHAR(32) NOT NULL,
  path VARCHAR(1024) NOT NULL,
  branch_name VARCHAR(255) NOT NULL
);

CREATE TABLE repository_checkpoints (
  id BIGSERIAL PRIMARY KEY,
  project_id BIGINT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  milestone_id BIGINT NULL REFERENCES project_milestones(id) ON DELETE SET NULL,
  commit_hash VARCHAR(64) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_repository_checkpoints_project_id ON repository_checkpoints (project_id, id);

-- +goose Down
DROP TABLE IF EXISTS repository_checkpoints;
DROP TABLE IF EXISTS project_repositories;
