-- +goose Up
ALTER TABLE repository_checkpoints
 ADD COLUMN previous_hash VARCHAR(64) NOT NULL DEFAULT '',
 ADD COLUMN state VARCHAR(16) NOT NULL DEFAULT 'baseline',
 ADD COLUMN changes_json JSON NULL,
 ADD COLUMN error_message VARCHAR(255) NOT NULL DEFAULT '';
CREATE TABLE repository_ai_consents (
 project_id BIGINT NOT NULL,
 user_id BIGINT NOT NULL,
 PRIMARY KEY (project_id,user_id),
 FOREIGN KEY (project_id,user_id) REFERENCES members(project_id,user_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
-- +goose Down
DROP TABLE repository_ai_consents;
ALTER TABLE repository_checkpoints DROP COLUMN previous_hash, DROP COLUMN state, DROP COLUMN changes_json, DROP COLUMN error_message;
