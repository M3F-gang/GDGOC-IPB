-- +goose Up
ALTER TABLE projects
  ADD COLUMN category VARCHAR(40) NOT NULL DEFAULT 'Company Profile',
  ADD COLUMN scope VARCHAR(2000) NOT NULL DEFAULT '',
  ADD COLUMN budget INT UNSIGNED NOT NULL DEFAULT 0,
  ADD COLUMN deadline VARCHAR(60) NOT NULL DEFAULT 'Menyesuaikan',
  ADD COLUMN revision_quota INT UNSIGNED NOT NULL DEFAULT 2,
  ADD COLUMN revisions_used INT UNSIGNED NOT NULL DEFAULT 0,
  ADD COLUMN agreement_version VARCHAR(20) NOT NULL DEFAULT 'v1.0',
  ADD COLUMN created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP;

CREATE TABLE project_clauses (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  project_id BIGINT NOT NULL,
  code VARCHAR(24) NOT NULL,
  title VARCHAR(120) NOT NULL,
  detail VARCHAR(1000) NOT NULL,
  INDEX by_project (project_id, id),
  FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE project_milestones (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  project_id BIGINT NOT NULL,
  title VARCHAR(160) NOT NULL,
  deliverable VARCHAR(500) NOT NULL DEFAULT '',
  criteria VARCHAR(500) NOT NULL DEFAULT '',
  amount INT UNSIGNED NOT NULL DEFAULT 0,
  due_date VARCHAR(60) NOT NULL DEFAULT 'Menyesuaikan',
  status VARCHAR(32) NOT NULL DEFAULT 'Menunggu pendanaan',
  evidence_url VARCHAR(2048) NOT NULL DEFAULT '',
  evidence_note VARCHAR(1000) NOT NULL DEFAULT '',
  client_feedback VARCHAR(1000) NOT NULL DEFAULT '',
  INDEX by_project (project_id, id),
  FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE project_events (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  project_id BIGINT NOT NULL,
  version VARCHAR(20) NOT NULL DEFAULT 'v1.0',
  actor VARCHAR(24) NOT NULL,
  action VARCHAR(600) NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX by_project (project_id, id),
  FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- +goose Down
DROP TABLE project_events, project_milestones, project_clauses;
ALTER TABLE projects
  DROP COLUMN created_at,
  DROP COLUMN agreement_version,
  DROP COLUMN revisions_used,
  DROP COLUMN revision_quota,
  DROP COLUMN deadline,
  DROP COLUMN budget,
  DROP COLUMN scope,
  DROP COLUMN category;
