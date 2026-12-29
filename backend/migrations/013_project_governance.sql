-- +goose NO TRANSACTION
-- +goose Up
ALTER TABLE projects ADD COLUMN owner_id BIGINT NULL, ADD CONSTRAINT project_owner_fk FOREIGN KEY (owner_id) REFERENCES users(id);
UPDATE projects p SET owner_id=(
 SELECT MIN(m.user_id) FROM members m JOIN users u ON u.id=m.user_id
 WHERE m.project_id=p.id AND u.role='Pelanggan biasa' HAVING COUNT(*)=1
);
ALTER TABLE project_milestones ADD COLUMN assigned_freelancer_id BIGINT NULL,
 ADD CONSTRAINT milestone_assignee_fk FOREIGN KEY (assigned_freelancer_id) REFERENCES users(id);
CREATE TABLE project_agreements (
 id BIGINT AUTO_INCREMENT PRIMARY KEY,
 project_id BIGINT NOT NULL,
 version_number INT UNSIGNED NOT NULL,
 snapshot JSON NOT NULL,
 state VARCHAR(24) NOT NULL DEFAULT 'pending',
 created_by BIGINT NOT NULL,
 created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE KEY (project_id,version_number),
 FOREIGN KEY(project_id) REFERENCES projects(id) ON DELETE CASCADE,
 FOREIGN KEY(created_by) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE agreement_signatures (
 agreement_id BIGINT NOT NULL,
 user_id BIGINT NOT NULL,
 signed_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY(agreement_id,user_id),
 FOREIGN KEY(agreement_id) REFERENCES project_agreements(id) ON DELETE CASCADE,
 FOREIGN KEY(user_id) REFERENCES users(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE project_applications (
 project_id BIGINT NOT NULL,
 freelancer_id BIGINT NOT NULL,
 state VARCHAR(24) NOT NULL,
 updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
 PRIMARY KEY(project_id,freelancer_id),
 FOREIGN KEY(project_id) REFERENCES projects(id) ON DELETE CASCADE,
 FOREIGN KEY(freelancer_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
-- +goose Down
DROP TABLE project_applications, agreement_signatures, project_agreements;
ALTER TABLE project_milestones DROP FOREIGN KEY milestone_assignee_fk, DROP COLUMN assigned_freelancer_id;
ALTER TABLE projects DROP FOREIGN KEY project_owner_fk, DROP COLUMN owner_id;
