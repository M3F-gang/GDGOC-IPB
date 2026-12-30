-- +goose Up
ALTER TABLE project_milestones
  ADD COLUMN tx_hash VARCHAR(66) NOT NULL DEFAULT '',
  ADD COLUMN wallet_address VARCHAR(42) NOT NULL DEFAULT '',
  ADD COLUMN chain_id BIGINT NOT NULL DEFAULT 0,
  ADD COLUMN tx_verified_at TIMESTAMPTZ NULL;

-- Prevent the same on-chain transaction from funding or releasing two milestones.
CREATE UNIQUE INDEX project_milestones_tx_hash_uidx
  ON project_milestones (chain_id, LOWER(tx_hash))
  WHERE tx_hash <> '';

-- +goose Down
DROP INDEX IF EXISTS project_milestones_tx_hash_uidx;
ALTER TABLE project_milestones
  DROP COLUMN IF EXISTS tx_verified_at,
  DROP COLUMN IF EXISTS chain_id,
  DROP COLUMN IF EXISTS wallet_address,
  DROP COLUMN IF EXISTS tx_hash;
