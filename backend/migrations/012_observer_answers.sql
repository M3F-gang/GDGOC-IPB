-- +goose Up
CREATE TABLE repository_observer_answers (
  id BIGSERIAL PRIMARY KEY,
  project_id BIGINT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  question VARCHAR(1000) NOT NULL,
  answer TEXT NOT NULL,
  citations_json JSONB NULL,
  commit_hash VARCHAR(64) NOT NULL DEFAULT '',
  previous_hash VARCHAR(64) NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_repository_observer_answers_project_id ON repository_observer_answers (project_id, id);

-- +goose Down
DROP TABLE IF EXISTS repository_observer_answers;
