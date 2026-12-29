-- +goose Up
CREATE TABLE project_disputes (
 id BIGINT AUTO_INCREMENT PRIMARY KEY,
 project_id BIGINT NOT NULL,
 milestone_id BIGINT NOT NULL,
 opened_by BIGINT NULL,
 reason VARCHAR(1000) NOT NULL,
 state VARCHAR(24) NOT NULL DEFAULT 'open',
 assigned_admin BIGINT NULL,
 decision VARCHAR(1000) NOT NULL DEFAULT '',
 outcome VARCHAR(24) NOT NULL DEFAULT '',
 created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 resolved_at DATETIME NULL,
 INDEX (state,id),
 INDEX (project_id,milestone_id),
 FOREIGN KEY(project_id) REFERENCES projects(id) ON DELETE CASCADE,
 FOREIGN KEY(milestone_id) REFERENCES project_milestones(id) ON DELETE CASCADE,
 FOREIGN KEY(opened_by) REFERENCES users(id),
 FOREIGN KEY(assigned_admin) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE dispute_events (
 id BIGINT AUTO_INCREMENT PRIMARY KEY,
 dispute_id BIGINT NOT NULL,
 actor_id BIGINT NULL,
 action VARCHAR(24) NOT NULL,
 note VARCHAR(1000) NOT NULL DEFAULT '',
 created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 INDEX (dispute_id,id),
 FOREIGN KEY(dispute_id) REFERENCES project_disputes(id) ON DELETE CASCADE,
 FOREIGN KEY(actor_id) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
INSERT INTO project_disputes(project_id,milestone_id,opened_by,reason,state)
 SELECT project_id,id,NULL,client_feedback,'open' FROM project_milestones WHERE status='Sengketa terbuka';
-- +goose Down
DROP TABLE dispute_events, project_disputes;
