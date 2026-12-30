-- +goose Up
CREATE TABLE users (
  id BIGSERIAL PRIMARY KEY,
  name VARCHAR(32) NOT NULL,
  email VARCHAR(254) NOT NULL UNIQUE,
  password_hash VARCHAR(128) NOT NULL,
  role VARCHAR(24) NOT NULL,
  CONSTRAINT users_role_check CHECK (role IN ('Freelancer', 'Pelanggan biasa'))
);

CREATE TABLE sessions (
  digest BYTEA PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX sessions_expires_at_idx ON sessions (expires_at);

CREATE TABLE projects (
  id BIGSERIAL PRIMARY KEY,
  name VARCHAR(120) NOT NULL
);

CREATE TABLE members (
  project_id BIGINT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  PRIMARY KEY (project_id, user_id)
);

CREATE TABLE analyses (
  id BIGSERIAL PRIMARY KEY,
  project_id BIGINT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  brief TEXT NOT NULL,
  progress INT NOT NULL DEFAULT 0,
  result VARCHAR(1024) NOT NULL DEFAULT ''
);
CREATE INDEX analyses_pending_idx ON analyses (progress, id);

-- +goose Down
DROP TABLE IF EXISTS analyses, members, projects, sessions, users;
