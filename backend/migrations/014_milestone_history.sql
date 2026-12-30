-- +goose Up
CREATE TABLE milestone_evidence (
 id BIGINT AUTO_INCREMENT PRIMARY KEY,
 project_id BIGINT NOT NULL,
 milestone_id BIGINT NOT NULL,
 user_id BIGINT NULL,
 evidence_url VARCHAR(2048) NOT NULL,
 evidence_note VARCHAR(1000) NOT NULL,
 created_at DATETIME NULL,
 INDEX (project_id,milestone_id,id),
 FOREIGN KEY(project_id) REFERENCES projects(id) ON DELETE CASCADE,
 FOREIGN KEY(milestone_id) REFERENCES project_milestones(id) ON DELETE CASCADE,
 FOREIGN KEY(user_id) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
INSERT INTO milestone_evidence(project_id,milestone_id,user_id,evidence_url,evidence_note,created_at)
 SELECT project_id,id,NULL,evidence_url,evidence_note,NULL FROM project_milestones WHERE evidence_url<>'';
CREATE TABLE milestone_revision_requests (
 id BIGINT AUTO_INCREMENT PRIMARY KEY,
 project_id BIGINT NOT NULL,
 milestone_id BIGINT NOT NULL,
 requested_by BIGINT NOT NULL,
 note VARCHAR(1000) NOT NULL,
 created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 INDEX (project_id,milestone_id,id),
 FOREIGN KEY(project_id) REFERENCES projects(id) ON DELETE CASCADE,
 FOREIGN KEY(milestone_id) REFERENCES project_milestones(id) ON DELETE CASCADE,
 FOREIGN KEY(requested_by) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
-- +goose Down
DROP TABLE milestone_revision_requests, milestone_evidence;
