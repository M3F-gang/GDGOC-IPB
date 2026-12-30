-- +goose Up
ALTER TABLE repository_checkpoints
  ADD COLUMN files_json TEXT NULL;

-- +goose Down
ALTER TABLE repository_checkpoints DROP COLUMN IF EXISTS files_json;
