-- +goose NO TRANSACTION
-- +goose Up
CREATE TABLE ai_consents (
 project_id BIGINT NOT NULL,
 user_id BIGINT NOT NULL,
 agreement_version VARCHAR(20) NOT NULL,
 PRIMARY KEY (project_id,user_id),
 FOREIGN KEY (project_id,user_id) REFERENCES members(project_id,user_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

ALTER TABLE analyses
 ADD COLUMN message_id BIGINT NULL,
 ADD COLUMN requested_by BIGINT NULL,
 ADD COLUMN freelancer_id BIGINT NULL,
 ADD COLUMN agreement_version VARCHAR(20) NOT NULL DEFAULT '',
 ADD COLUMN rate_idr INT UNSIGNED NOT NULL DEFAULT 0,
 ADD COLUMN state VARCHAR(16) NOT NULL DEFAULT 'legacy',
 ADD COLUMN recommendation JSON NULL,
 ADD COLUMN error_message VARCHAR(255) NOT NULL DEFAULT '',
 ADD COLUMN attempts INT NOT NULL DEFAULT 0,
 ADD COLUMN available_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 ADD COLUMN lease_until DATETIME NULL,
 ADD INDEX claim_job(state,available_at,id),
 ADD INDEX by_message(message_id,project_id,agreement_version,state),
 ADD CONSTRAINT analysis_message_fk FOREIGN KEY(message_id) REFERENCES messages(id) ON DELETE CASCADE;

CREATE TABLE ai_tool_calls (
 analysis_id BIGINT NOT NULL,
 name VARCHAR(40) NOT NULL,
 position INT NOT NULL CHECK (position BETWEEN 1 AND 5),
 duration_ms INT NOT NULL,
 payload JSON NOT NULL,
 PRIMARY KEY(analysis_id,name),
 UNIQUE(analysis_id,position),
 FOREIGN KEY (analysis_id) REFERENCES analyses(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- +goose Down
DROP TABLE ai_tool_calls;
ALTER TABLE analyses DROP FOREIGN KEY analysis_message_fk;
ALTER TABLE analyses
 DROP INDEX claim_job, DROP INDEX by_message,
 DROP COLUMN message_id, DROP COLUMN requested_by, DROP COLUMN freelancer_id,
 DROP COLUMN agreement_version, DROP COLUMN rate_idr, DROP COLUMN state,
 DROP COLUMN recommendation, DROP COLUMN error_message, DROP COLUMN attempts,
 DROP COLUMN available_at, DROP COLUMN lease_until;
DROP TABLE ai_consents;
