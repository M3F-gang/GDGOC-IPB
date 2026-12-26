-- +goose NO TRANSACTION
-- +goose Up
CREATE TABLE users (
 id BIGINT AUTO_INCREMENT PRIMARY KEY,
 name VARCHAR(32) NOT NULL,
 email VARCHAR(254) COLLATE utf8mb4_bin NOT NULL UNIQUE,
 password_hash VARCHAR(128) NOT NULL,
 role VARCHAR(24) NOT NULL CHECK (role IN ('Freelancer','Pelanggan biasa'))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE sessions (
 digest VARBINARY(32) PRIMARY KEY,
 user_id BIGINT NOT NULL,
 expires_at DATETIME NOT NULL,
 INDEX (expires_at),
 FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;
CREATE TABLE projects (
 id BIGINT AUTO_INCREMENT PRIMARY KEY, name VARCHAR(120) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
CREATE TABLE members (
 project_id BIGINT NOT NULL, user_id BIGINT NOT NULL,
 PRIMARY KEY(project_id,user_id),
 FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
 FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;
CREATE TABLE analyses (
 id BIGINT AUTO_INCREMENT PRIMARY KEY,
 project_id BIGINT NOT NULL, brief TEXT NOT NULL,
 progress INT NOT NULL DEFAULT 0, result VARCHAR(1024) NOT NULL DEFAULT '',
 INDEX pending (progress,id),
 FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
-- +goose Down
DROP TABLE analyses, members, projects, sessions, users;
