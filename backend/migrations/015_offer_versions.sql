-- +goose NO TRANSACTION
-- +goose Up
ALTER TABLE project_offer_items ADD COLUMN batch_version INT UNSIGNED NOT NULL DEFAULT 0,
 ADD INDEX by_batch (project_id,batch_version,id);
ALTER TABLE projects ADD COLUMN legacy_offer_status VARCHAR(40) NULL;
UPDATE projects p SET legacy_offer_status=offer_status,offer_status='Belum ada penawaran'
 WHERE EXISTS(SELECT 1 FROM project_offer_items i WHERE i.project_id=p.id);
CREATE TABLE project_offer_decisions (
 id BIGINT AUTO_INCREMENT PRIMARY KEY,
 project_id BIGINT NOT NULL,
 batch_version INT UNSIGNED NOT NULL,
 freelancer_id BIGINT NOT NULL,
 decided_by BIGINT NOT NULL,
 status VARCHAR(40) NOT NULL,
 total BIGINT UNSIGNED NOT NULL,
 items JSON NOT NULL,
 decided_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE KEY (project_id,batch_version),
 FOREIGN KEY(project_id) REFERENCES projects(id) ON DELETE CASCADE,
 FOREIGN KEY(freelancer_id) REFERENCES users(id),
 FOREIGN KEY(decided_by) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
-- +goose Down
DROP TABLE project_offer_decisions;
UPDATE projects SET offer_status=legacy_offer_status WHERE legacy_offer_status IS NOT NULL;
ALTER TABLE projects DROP COLUMN legacy_offer_status;
ALTER TABLE project_offer_items DROP INDEX by_batch, DROP COLUMN batch_version;
