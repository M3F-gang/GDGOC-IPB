-- +goose Up
ALTER TABLE projects
  ADD COLUMN approved_addon_value BIGINT NOT NULL DEFAULT 0 CHECK (approved_addon_value >= 0),
  ADD COLUMN offer_version INT NOT NULL DEFAULT 1 CHECK (offer_version >= 1),
  ADD COLUMN offer_status VARCHAR(40) NOT NULL DEFAULT 'Belum ada penawaran';

CREATE TABLE project_offer_items (
  id BIGSERIAL PRIMARY KEY,
  project_id BIGINT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  label VARCHAR(160) NOT NULL,
  clause_ref VARCHAR(40) NOT NULL DEFAULT 'Klausul 1',
  reason VARCHAR(500) NOT NULL DEFAULT '',
  price BIGINT NOT NULL DEFAULT 0 CHECK (price >= 0),
  selected BOOLEAN NOT NULL DEFAULT TRUE,
  created_by BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX project_offer_items_by_project_idx ON project_offer_items (project_id, id);

-- +goose Down
DROP TABLE IF EXISTS project_offer_items;
ALTER TABLE projects
  DROP COLUMN IF EXISTS offer_status,
  DROP COLUMN IF EXISTS offer_version,
  DROP COLUMN IF EXISTS approved_addon_value;
