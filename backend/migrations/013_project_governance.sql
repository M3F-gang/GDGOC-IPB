-- +goose Up
ALTER TABLE projects
  ADD COLUMN owner_id BIGINT NULL REFERENCES users(id);

UPDATE projects p
SET owner_id = sub.owner_id
FROM (
  SELECT m.project_id, MIN(m.user_id) AS owner_id
  FROM members m
  JOIN users u ON u.id = m.user_id
  WHERE u.role = 'Pelanggan biasa'
  GROUP BY m.project_id
  HAVING COUNT(*) = 1
) sub
WHERE p.id = sub.project_id;

ALTER TABLE project_milestones
  ADD COLUMN assigned_freelancer_id BIGINT NULL REFERENCES users(id);

CREATE TABLE project_agreements (
  id BIGSERIAL PRIMARY KEY,
  project_id BIGINT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  version_number INTEGER NOT NULL CHECK (version_number >= 0),
  snapshot JSONB NOT NULL,
  state VARCHAR(24) NOT NULL DEFAULT 'pending',
  created_by BIGINT NOT NULL REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (project_id, version_number)
);

CREATE TABLE agreement_signatures (
  agreement_id BIGINT NOT NULL REFERENCES project_agreements(id) ON DELETE CASCADE,
  user_id BIGINT NOT NULL REFERENCES users(id),
  signed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (agreement_id, user_id)
);

CREATE TABLE project_applications (
  project_id BIGINT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  freelancer_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  state VARCHAR(24) NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (project_id, freelancer_id)
);

-- +goose Down
DROP TABLE IF EXISTS project_applications, agreement_signatures, project_agreements;
ALTER TABLE project_milestones DROP COLUMN IF EXISTS assigned_freelancer_id;
ALTER TABLE projects DROP COLUMN IF EXISTS owner_id;
