-- name: Register :one
INSERT INTO users(name,email,password_hash,role) VALUES ($1,$2,$3,$4) RETURNING id;
-- name: Credentials :one
SELECT id,password_hash,role FROM users WHERE email=$1;
-- name: GoogleAccount :one
SELECT u.id,u.role FROM users u JOIN google_accounts g ON g.user_id=u.id WHERE g.subject=$1 FOR UPDATE;
-- name: LinkGoogle :exec
INSERT INTO google_accounts(subject,user_id) VALUES ($1,$2);
-- name: NewSession :exec
INSERT INTO sessions(digest,user_id,expires_at) VALUES ($1,$2,NOW() + make_interval(days => sqlc.arg(days)::int));
-- name: EndSession :exec
DELETE FROM sessions WHERE digest=$1 OR expires_at<=NOW();
-- name: Profile :one
SELECT u.id,u.name,u.email,u.role FROM users u JOIN sessions s ON s.user_id=u.id WHERE s.digest=$1 AND s.expires_at>NOW();
-- name: CreateProject :one
INSERT INTO projects(name) VALUES ($1) RETURNING id;
-- name: AddMember :exec
INSERT INTO members(project_id,user_id) VALUES ($1,$2);
-- name: ProjectFor :one
SELECT p.id,p.name FROM projects p JOIN members m ON p.id=m.project_id WHERE m.project_id=$1 AND m.user_id=$2;
-- name: MyProjects :many
SELECT p.id,p.name FROM projects p JOIN members m ON p.id=m.project_id WHERE m.user_id=$1 ORDER BY p.id DESC;
-- name: Freelancer :one
SELECT u.id FROM users u JOIN freelancer_profiles f ON f.user_id=u.id WHERE u.email=$1 AND u.role='Freelancer';
-- name: FreelancerProfileFor :one
SELECT user_id,display_name,skills,rate,description,portfolio_url FROM freelancer_profiles WHERE user_id=$1;
-- name: SaveFreelancerProfile :exec
INSERT INTO freelancer_profiles(user_id,display_name,skills,rate,description,portfolio_url)
VALUES ($1,$2,$3,$4,$5,$6)
ON CONFLICT (user_id) DO UPDATE SET
display_name=EXCLUDED.display_name,skills=EXCLUDED.skills,
rate=EXCLUDED.rate,description=EXCLUDED.description,portfolio_url=EXCLUDED.portfolio_url;
-- name: NextAnalysis :one
SELECT id,project_id,brief,requested_by,freelancer_id,agreement_version,rate_idr,attempts
FROM analyses WHERE (state='queued' AND available_at<=NOW())
OR (state='running' AND lease_until<=NOW())
ORDER BY id LIMIT 1 FOR UPDATE SKIP LOCKED;
-- name: AIClauses :many
SELECT code,title,detail FROM project_clauses WHERE project_id=$1 ORDER BY id;
-- name: AIRevisions :many
SELECT version,action FROM project_events WHERE project_id=$1 AND actor='Klien'
AND action LIKE 'Meminta revisi pada %' ORDER BY id DESC LIMIT 20;
-- name: AIAdditions :many
SELECT deliverable FROM project_milestones WHERE project_id=$1 AND title LIKE 'Pekerjaan Tambahan (%)' ORDER BY id;
