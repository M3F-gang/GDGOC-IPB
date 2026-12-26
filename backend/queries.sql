-- name: Register :one
INSERT INTO users(name,email,password_hash,role) VALUES ($1,$2,$3,$4) RETURNING id;
-- name: Credentials :one
SELECT id,password_hash FROM users WHERE email=$1;
-- name: NewSession :exec
INSERT INTO sessions(digest,user_id) VALUES ($1,$2);
-- name: EndSession :exec
DELETE FROM sessions WHERE digest=$1 OR expires_at<=now();
-- name: Profile :one
SELECT u.id,u.name,u.email,u.role FROM users u JOIN sessions s ON s.user_id=u.id WHERE digest=$1 AND expires_at>now();
-- name: CreateProject :one
WITH p AS (INSERT INTO projects(name) VALUES ($1) RETURNING id)
INSERT INTO members(project_id,user_id) SELECT id,$2 FROM p RETURNING project_id;
-- name: ProjectFor :one
SELECT p.* FROM projects p JOIN members m ON p.id=m.project_id WHERE m.project_id=$1 AND m.user_id=$2;
-- name: MyProjects :many
SELECT p.* FROM projects p JOIN members m ON p.id=m.project_id WHERE m.user_id=$1 ORDER BY p.id DESC;
-- name: Invite :one
INSERT INTO members(project_id,user_id) SELECT $1,id FROM users WHERE email=$2 AND role='Freelancer'
ON CONFLICT DO NOTHING RETURNING user_id;
-- name: Enqueue :one
INSERT INTO analyses(project_id,brief) VALUES ($1,$2) RETURNING id;
-- name: Progress :one
SELECT progress,result FROM analyses WHERE id=$1 AND project_id=$2;
-- name: UpdateProgress :exec
UPDATE analyses SET progress=$2,result=$3 WHERE id=$1;
