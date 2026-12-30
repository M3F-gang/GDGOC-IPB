-- +goose Up
CREATE TABLE project_repositories (
 project_id BIGINT PRIMARY KEY,
 host VARCHAR(32) NOT NULL,
 path VARCHAR(1024) NOT NULL,
 branch_name VARCHAR(255) NOT NULL,
 FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE repository_checkpoints (
 id BIGINT AUTO_INCREMENT PRIMARY KEY,
 project_id BIGINT NOT NULL,
 milestone_id BIGINT NULL,
 commit_hash VARCHAR(64) NOT NULL,
 created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 INDEX (project_id,id),
 FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
 FOREIGN KEY (milestone_id) REFERENCES project_milestones(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
-- +goose Down
DROP TABLE repository_checkpoints;
DROP TABLE project_repositories;
