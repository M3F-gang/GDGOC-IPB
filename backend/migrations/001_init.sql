-- +goose Up
CREATE TABLE users (
 id bigserial PRIMARY KEY, name text NOT NULL, email text UNIQUE NOT NULL,
 password_hash text NOT NULL, role text NOT NULL CHECK (role IN ('Freelancer','Pelanggan biasa'))
);
CREATE TABLE sessions (
 digest bytea PRIMARY KEY, user_id bigint NOT NULL REFERENCES users ON DELETE CASCADE,
 expires_at timestamptz NOT NULL DEFAULT now()+interval '7 days'
);
CREATE TABLE projects (id bigserial PRIMARY KEY, name text NOT NULL);
CREATE TABLE members (
 project_id bigint REFERENCES projects ON DELETE CASCADE,
 user_id bigint REFERENCES users ON DELETE CASCADE,
 PRIMARY KEY(project_id,user_id)
);
CREATE TABLE analyses (
 id bigserial PRIMARY KEY, project_id bigint NOT NULL REFERENCES projects ON DELETE CASCADE,
 brief text NOT NULL, progress integer NOT NULL DEFAULT 0, result text NOT NULL DEFAULT ''
);
-- +goose Down
DROP TABLE analyses, members, projects, sessions, users;
