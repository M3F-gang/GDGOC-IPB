-- +goose Up
ALTER TABLE repository_checkpoints
 ADD COLUMN files_json LONGTEXT NULL;
-- +goose Down
ALTER TABLE repository_checkpoints DROP COLUMN files_json;
