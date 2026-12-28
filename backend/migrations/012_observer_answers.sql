-- +goose Up
CREATE TABLE repository_observer_answers (
 id BIGINT AUTO_INCREMENT PRIMARY KEY,
 project_id BIGINT NOT NULL,
 user_id BIGINT NOT NULL,
 question VARCHAR(1000) NOT NULL,
 answer TEXT NOT NULL,
 citations_json JSON NULL,
 commit_hash VARCHAR(64) NOT NULL DEFAULT '',
 previous_hash VARCHAR(64) NOT NULL DEFAULT '',
 created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 INDEX (project_id, id),
 FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
 FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
-- +goose Down
DROP TABLE repository_observer_answers;
