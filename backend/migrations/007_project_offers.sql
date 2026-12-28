-- +goose Up
ALTER TABLE projects
  ADD COLUMN approved_addon_value INT UNSIGNED NOT NULL DEFAULT 0,
  ADD COLUMN offer_version INT UNSIGNED NOT NULL DEFAULT 1,
  ADD COLUMN offer_status VARCHAR(40) NOT NULL DEFAULT 'Belum ada penawaran';

CREATE TABLE project_offer_items (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  project_id BIGINT NOT NULL,
  label VARCHAR(160) NOT NULL,
  clause_ref VARCHAR(40) NOT NULL DEFAULT 'Klausul 1',
  reason VARCHAR(500) NOT NULL DEFAULT '',
  price INT UNSIGNED NOT NULL DEFAULT 0,
  selected TINYINT(1) NOT NULL DEFAULT 1,
  created_by BIGINT NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX by_project (project_id, id),
  FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
  FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- +goose Down
DROP TABLE project_offer_items;
ALTER TABLE projects
  DROP COLUMN offer_status,
  DROP COLUMN offer_version,
  DROP COLUMN approved_addon_value;
