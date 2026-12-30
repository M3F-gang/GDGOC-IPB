-- +goose Up
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS wallet_address VARCHAR(42) NOT NULL DEFAULT '';

-- +goose Down
ALTER TABLE users
  DROP COLUMN IF EXISTS wallet_address;
