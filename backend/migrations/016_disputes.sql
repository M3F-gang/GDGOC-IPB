-- +goose Up
CREATE TABLE project_disputes (
  id BIGSERIAL PRIMARY KEY,
  project_id BIGINT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  milestone_id BIGINT NOT NULL REFERENCES project_milestones(id) ON DELETE CASCADE,
  opened_by BIGINT NULL REFERENCES users(id),
  reason VARCHAR(1000) NOT NULL,
  state VARCHAR(24) NOT NULL DEFAULT 'open',
  assigned_admin BIGINT NULL REFERENCES users(id),
  decision VARCHAR(1000) NOT NULL DEFAULT '',
  outcome VARCHAR(24) NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  resolved_at TIMESTAMPTZ NULL
);
CREATE INDEX idx_project_disputes_state_id ON project_disputes (state, id);
CREATE INDEX idx_project_disputes_proj_ms ON project_disputes (project_id, milestone_id);

CREATE TABLE dispute_events (
  id BIGSERIAL PRIMARY KEY,
  dispute_id BIGINT NOT NULL REFERENCES project_disputes(id) ON DELETE CASCADE,
  actor_id BIGINT NULL REFERENCES users(id),
  action VARCHAR(24) NOT NULL,
  note VARCHAR(1000) NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_dispute_events_dispute_id ON dispute_events (dispute_id, id);

INSERT INTO project_disputes (project_id, milestone_id, opened_by, reason, state)
SELECT project_id, id, NULL, client_feedback, 'open'
FROM project_milestones
WHERE status = 'Sengketa terbuka';

-- +goose Down
DROP TABLE IF EXISTS dispute_events, project_disputes;
