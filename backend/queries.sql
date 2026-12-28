-- name: Register :execlastid
INSERT INTO users(name,email,password_hash,role) VALUES (?,?,?,?);
-- name: Credentials :one
SELECT id,password_hash,role FROM users WHERE email=?;
-- name: GoogleAccount :one
SELECT u.id,u.role FROM users u JOIN google_accounts g ON g.user_id=u.id WHERE g.subject=? FOR UPDATE;
-- name: LinkGoogle :exec
INSERT INTO google_accounts(subject,user_id) VALUES (?,?);
-- name: NewSession :exec
INSERT INTO sessions(digest,user_id,expires_at) VALUES (?,?,TIMESTAMPADD(DAY,sqlc.arg(days),UTC_TIMESTAMP()));
-- name: EndSession :exec
DELETE FROM sessions WHERE digest=? OR expires_at<=UTC_TIMESTAMP();
-- name: Profile :one
SELECT u.id,u.name,u.email,u.role FROM users u JOIN sessions s ON s.user_id=u.id WHERE s.digest=? AND s.expires_at>UTC_TIMESTAMP();
-- name: CreateProject :execlastid
INSERT INTO projects(name) VALUES (?);
-- name: AddMember :exec
INSERT INTO members(project_id,user_id) VALUES (?,?);
-- name: ProjectFor :one
SELECT p.id,p.name FROM projects p JOIN members m ON p.id=m.project_id WHERE m.project_id=? AND m.user_id=?;
-- name: MyProjects :many
SELECT p.id,p.name FROM projects p JOIN members m ON p.id=m.project_id WHERE m.user_id=? ORDER BY p.id DESC;
-- name: Freelancer :one
SELECT u.id FROM users u JOIN freelancer_profiles f ON f.user_id=u.id WHERE u.email=? AND u.role='Freelancer';
-- name: FreelancerProfileFor :one
SELECT * FROM freelancer_profiles WHERE user_id=?;
-- name: SaveFreelancerProfile :exec
INSERT INTO freelancer_profiles(user_id,display_name,skills,rate,description,portfolio_url)
VALUES (?,?,?,?,?,?)
ON DUPLICATE KEY UPDATE display_name=VALUES(display_name),skills=VALUES(skills),
rate=VALUES(rate),description=VALUES(description),portfolio_url=VALUES(portfolio_url);
-- name: NextAnalysis :one
SELECT id,project_id,brief,requested_by,freelancer_id,agreement_version,rate_idr,attempts
FROM analyses WHERE (state='queued' AND available_at<=UTC_TIMESTAMP())
OR (state='running' AND lease_until<=UTC_TIMESTAMP())
ORDER BY id LIMIT 1 FOR UPDATE SKIP LOCKED;
-- name: AIClauses :many
SELECT code,title,detail FROM project_clauses WHERE project_id=? ORDER BY id;
-- name: AIRevisions :many
SELECT version,action FROM project_events WHERE project_id=? AND actor='Klien'
AND action LIKE 'Meminta revisi pada %' ORDER BY id DESC LIMIT 20;
-- name: AIAdditions :many
SELECT deliverable FROM project_milestones WHERE project_id=? AND title LIKE 'Pekerjaan Tambahan (%)' ORDER BY id;
