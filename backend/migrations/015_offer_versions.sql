-- +goose Up
ALTER TABLE project_offer_items
  ADD COLUMN batch_version INTEGER NOT NULL DEFAULT 0 CHECK (batch_version >= 0);
CREATE INDEX idx_project_offer_items_batch ON project_offer_items (project_id, batch_version, id);

ALTER TABLE projects
  ADD COLUMN legacy_offer_status VARCHAR(40) NULL;

UPDATE projects p
SET legacy_offer_status = p.offer_status,
    offer_status = 'Belum ada penawaran'
WHERE EXISTS (
  SELECT 1 FROM project_offer_items i WHERE i.project_id = p.id
);

CREATE TABLE project_offer_decisions (
  id BIGSERIAL PRIMARY KEY,
  project_id BIGINT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  batch_version INTEGER NOT NULL CHECK (batch_version >= 0),
  freelancer_id BIGINT NOT NULL REFERENCES users(id),
  decided_by BIGINT NOT NULL REFERENCES users(id),
  status VARCHAR(40) NOT NULL,
  total BIGINT NOT NULL CHECK (total >= 0),
  items JSONB NOT NULL,
  decided_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (project_id, batch_version)
);

-- +goose Down
DROP TABLE IF EXISTS project_offer_decisions;
UPDATE projects SET offer_status = legacy_offer_status WHERE legacy_offer_status IS NOT NULL;
ALTER TABLE projects DROP COLUMN IF EXISTS legacy_offer_status;
DROP INDEX IF EXISTS idx_project_offer_items_batch;
ALTER TABLE project_offer_items DROP COLUMN IF EXISTS batch_version;
