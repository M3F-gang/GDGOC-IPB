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
SELECT p.* FROM projects p JOIN members m ON p.id=m.project_id WHERE m.project_id=? AND m.user_id=?;
-- name: MyProjects :many
SELECT p.* FROM projects p JOIN members m ON p.id=m.project_id WHERE m.user_id=? ORDER BY p.id DESC;
-- name: Freelancer :one
SELECT u.id FROM users u JOIN freelancer_profiles f ON f.user_id=u.id WHERE u.email=? AND u.role='Freelancer';
-- name: FreelancerProfileFor :one
SELECT * FROM freelancer_profiles WHERE user_id=?;
-- name: SaveFreelancerProfile :exec
INSERT INTO freelancer_profiles(user_id,display_name,skills,rate,description,portfolio_url)
VALUES (?,?,?,?,?,?)
ON DUPLICATE KEY UPDATE display_name=VALUES(display_name),skills=VALUES(skills),
rate=VALUES(rate),description=VALUES(description),portfolio_url=VALUES(portfolio_url);
-- name: Enqueue :execlastid
INSERT INTO analyses(project_id,brief) VALUES (?,?);
-- name: Progress :one
SELECT progress,result FROM analyses WHERE id=? AND project_id=?;
-- name: NextAnalysis :one
SELECT id,brief FROM analyses WHERE progress=0 ORDER BY id LIMIT 1 FOR UPDATE SKIP LOCKED;
-- name: FinishAnalysis :exec
UPDATE analyses SET progress=100,result=? WHERE id=?;
