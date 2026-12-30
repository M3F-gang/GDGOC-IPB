// Code generated for PostgreSQL (sqlc-compatible schema: queries.sql).

package db

import (
	"context"
	"database/sql"
)

const aIAdditions = `-- name: AIAdditions :many
SELECT deliverable FROM project_milestones WHERE project_id=$1 AND title LIKE 'Pekerjaan Tambahan (%)' ORDER BY id
`

func (q *Queries) AIAdditions(ctx context.Context, projectID int64) ([]string, error) {
	rows, err := q.db.QueryContext(ctx, aIAdditions, projectID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var items []string
	for rows.Next() {
		var deliverable string
		if err := rows.Scan(&deliverable); err != nil {
			return nil, err
		}
		items = append(items, deliverable)
	}
	if err := rows.Close(); err != nil {
		return nil, err
	}
	return items, rows.Err()
}

const aIClauses = `-- name: AIClauses :many
SELECT code,title,detail FROM project_clauses WHERE project_id=$1 ORDER BY id
`

type AIClausesRow struct {
	Code   string `json:"code"`
	Title  string `json:"title"`
	Detail string `json:"detail"`
}

func (q *Queries) AIClauses(ctx context.Context, projectID int64) ([]AIClausesRow, error) {
	rows, err := q.db.QueryContext(ctx, aIClauses, projectID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var items []AIClausesRow
	for rows.Next() {
		var i AIClausesRow
		if err := rows.Scan(&i.Code, &i.Title, &i.Detail); err != nil {
			return nil, err
		}
		items = append(items, i)
	}
	if err := rows.Close(); err != nil {
		return nil, err
	}
	return items, rows.Err()
}

const aIRevisions = `-- name: AIRevisions :many
SELECT version,action FROM project_events WHERE project_id=$1 AND actor='Klien'
AND action LIKE 'Meminta revisi pada %' ORDER BY id DESC LIMIT 20
`

type AIRevisionsRow struct {
	Version string `json:"version"`
	Action  string `json:"action"`
}

func (q *Queries) AIRevisions(ctx context.Context, projectID int64) ([]AIRevisionsRow, error) {
	rows, err := q.db.QueryContext(ctx, aIRevisions, projectID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var items []AIRevisionsRow
	for rows.Next() {
		var i AIRevisionsRow
		if err := rows.Scan(&i.Version, &i.Action); err != nil {
			return nil, err
		}
		items = append(items, i)
	}
	if err := rows.Close(); err != nil {
		return nil, err
	}
	return items, rows.Err()
}

const addMember = `-- name: AddMember :exec
INSERT INTO members(project_id,user_id) VALUES ($1,$2)
`

type AddMemberParams struct {
	ProjectID int64 `json:"project_id"`
	UserID    int64 `json:"user_id"`
}

func (q *Queries) AddMember(ctx context.Context, arg AddMemberParams) error {
	_, err := q.db.ExecContext(ctx, addMember, arg.ProjectID, arg.UserID)
	return err
}

const createProject = `-- name: CreateProject :one
INSERT INTO projects(name) VALUES ($1) RETURNING id
`

func (q *Queries) CreateProject(ctx context.Context, name string) (int64, error) {
	var id int64
	err := q.db.QueryRowContext(ctx, createProject, name).Scan(&id)
	return id, err
}

const credentials = `-- name: Credentials :one
SELECT id,password_hash,role FROM users WHERE email=$1
`

type CredentialsRow struct {
	ID           int64  `json:"id"`
	PasswordHash string `json:"password_hash"`
	Role         string `json:"role"`
}

func (q *Queries) Credentials(ctx context.Context, email string) (CredentialsRow, error) {
	row := q.db.QueryRowContext(ctx, credentials, email)
	var i CredentialsRow
	err := row.Scan(&i.ID, &i.PasswordHash, &i.Role)
	return i, err
}

const endSession = `-- name: EndSession :exec
DELETE FROM sessions WHERE digest=$1 OR expires_at<=NOW()
`

func (q *Queries) EndSession(ctx context.Context, digest []byte) error {
	_, err := q.db.ExecContext(ctx, endSession, digest)
	return err
}

const freelancer = `-- name: Freelancer :one
SELECT u.id FROM users u JOIN freelancer_profiles f ON f.user_id=u.id WHERE u.email=$1 AND u.role='Freelancer'
`

func (q *Queries) Freelancer(ctx context.Context, email string) (int64, error) {
	row := q.db.QueryRowContext(ctx, freelancer, email)
	var id int64
	err := row.Scan(&id)
	return id, err
}

const freelancerProfileFor = `-- name: FreelancerProfileFor :one
SELECT user_id, display_name, skills, rate, description, portfolio_url FROM freelancer_profiles WHERE user_id=$1
`

func (q *Queries) FreelancerProfileFor(ctx context.Context, userID int64) (FreelancerProfile, error) {
	row := q.db.QueryRowContext(ctx, freelancerProfileFor, userID)
	var i FreelancerProfile
	err := row.Scan(
		&i.UserID,
		&i.DisplayName,
		&i.Skills,
		&i.Rate,
		&i.Description,
		&i.PortfolioUrl,
	)
	return i, err
}

const googleAccount = `-- name: GoogleAccount :one
SELECT u.id,u.role FROM users u JOIN google_accounts g ON g.user_id=u.id WHERE g.subject=$1 FOR UPDATE
`

type GoogleAccountRow struct {
	ID   int64  `json:"id"`
	Role string `json:"role"`
}

func (q *Queries) GoogleAccount(ctx context.Context, subject string) (GoogleAccountRow, error) {
	row := q.db.QueryRowContext(ctx, googleAccount, subject)
	var i GoogleAccountRow
	err := row.Scan(&i.ID, &i.Role)
	return i, err
}

const linkGoogle = `-- name: LinkGoogle :exec
INSERT INTO google_accounts(subject,user_id) VALUES ($1,$2)
`

type LinkGoogleParams struct {
	Subject string `json:"subject"`
	UserID  int64  `json:"user_id"`
}

func (q *Queries) LinkGoogle(ctx context.Context, arg LinkGoogleParams) error {
	_, err := q.db.ExecContext(ctx, linkGoogle, arg.Subject, arg.UserID)
	return err
}

const myProjects = `-- name: MyProjects :many
SELECT p.id,p.name FROM projects p JOIN members m ON p.id=m.project_id WHERE m.user_id=$1 ORDER BY p.id DESC
`

type MyProjectsRow struct {
	ID   int64  `json:"id"`
	Name string `json:"name"`
}

func (q *Queries) MyProjects(ctx context.Context, userID int64) ([]MyProjectsRow, error) {
	rows, err := q.db.QueryContext(ctx, myProjects, userID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var items []MyProjectsRow
	for rows.Next() {
		var i MyProjectsRow
		if err := rows.Scan(&i.ID, &i.Name); err != nil {
			return nil, err
		}
		items = append(items, i)
	}
	if err := rows.Close(); err != nil {
		return nil, err
	}
	return items, rows.Err()
}

const newSession = `-- name: NewSession :exec
INSERT INTO sessions(digest,user_id,expires_at) VALUES ($1,$2,NOW() + make_interval(days => $3::int))
`

type NewSessionParams struct {
	Digest []byte `json:"digest"`
	UserID int64  `json:"user_id"`
	Days   int32  `json:"days"`
}

func (q *Queries) NewSession(ctx context.Context, arg NewSessionParams) error {
	_, err := q.db.ExecContext(ctx, newSession, arg.Digest, arg.UserID, arg.Days)
	return err
}

const nextAnalysis = `-- name: NextAnalysis :one
SELECT id,project_id,brief,requested_by,freelancer_id,agreement_version,rate_idr,attempts
FROM analyses WHERE (state='queued' AND available_at<=NOW())
OR (state='running' AND lease_until<=NOW())
ORDER BY id LIMIT 1 FOR UPDATE SKIP LOCKED
`

type NextAnalysisRow struct {
	ID               int64         `json:"id"`
	ProjectID        int64         `json:"project_id"`
	Brief            string        `json:"brief"`
	RequestedBy      sql.NullInt64 `json:"requested_by"`
	FreelancerID     sql.NullInt64 `json:"freelancer_id"`
	AgreementVersion string        `json:"agreement_version"`
	RateIdr          uint32        `json:"rate_idr"`
	Attempts         int32         `json:"attempts"`
}

func (q *Queries) NextAnalysis(ctx context.Context) (NextAnalysisRow, error) {
	row := q.db.QueryRowContext(ctx, nextAnalysis)
	var i NextAnalysisRow
	err := row.Scan(
		&i.ID,
		&i.ProjectID,
		&i.Brief,
		&i.RequestedBy,
		&i.FreelancerID,
		&i.AgreementVersion,
		&i.RateIdr,
		&i.Attempts,
	)
	return i, err
}

const profile = `-- name: Profile :one
SELECT u.id,u.name,u.email,u.role FROM users u JOIN sessions s ON s.user_id=u.id WHERE s.digest=$1 AND s.expires_at>NOW()
`

type ProfileRow struct {
	ID    int64  `json:"id"`
	Name  string `json:"name"`
	Email string `json:"email"`
	Role  string `json:"role"`
}

func (q *Queries) Profile(ctx context.Context, digest []byte) (ProfileRow, error) {
	row := q.db.QueryRowContext(ctx, profile, digest)
	var i ProfileRow
	err := row.Scan(
		&i.ID,
		&i.Name,
		&i.Email,
		&i.Role,
	)
	return i, err
}

const projectFor = `-- name: ProjectFor :one
SELECT p.id,p.name FROM projects p JOIN members m ON p.id=m.project_id WHERE m.project_id=$1 AND m.user_id=$2
`

type ProjectForParams struct {
	ProjectID int64 `json:"project_id"`
	UserID    int64 `json:"user_id"`
}

type ProjectForRow struct {
	ID   int64  `json:"id"`
	Name string `json:"name"`
}

func (q *Queries) ProjectFor(ctx context.Context, arg ProjectForParams) (ProjectForRow, error) {
	row := q.db.QueryRowContext(ctx, projectFor, arg.ProjectID, arg.UserID)
	var i ProjectForRow
	err := row.Scan(&i.ID, &i.Name)
	return i, err
}

const register = `-- name: Register :one
INSERT INTO users(name,email,password_hash,role) VALUES ($1,$2,$3,$4) RETURNING id
`

type RegisterParams struct {
	Name         string `json:"name"`
	Email        string `json:"email"`
	PasswordHash string `json:"password_hash"`
	Role         string `json:"role"`
}

func (q *Queries) Register(ctx context.Context, arg RegisterParams) (int64, error) {
	var id int64
	err := q.db.QueryRowContext(ctx, register,
		arg.Name,
		arg.Email,
		arg.PasswordHash,
		arg.Role,
	).Scan(&id)
	return id, err
}

const saveFreelancerProfile = `-- name: SaveFreelancerProfile :exec
INSERT INTO freelancer_profiles(user_id,display_name,skills,rate,description,portfolio_url)
VALUES ($1,$2,$3,$4,$5,$6)
ON CONFLICT (user_id) DO UPDATE SET
display_name=EXCLUDED.display_name,skills=EXCLUDED.skills,
rate=EXCLUDED.rate,description=EXCLUDED.description,portfolio_url=EXCLUDED.portfolio_url
`

type SaveFreelancerProfileParams struct {
	UserID       int64  `json:"user_id"`
	DisplayName  string `json:"display_name"`
	Skills       string `json:"skills"`
	Rate         uint32 `json:"rate"`
	Description  string `json:"description"`
	PortfolioUrl string `json:"portfolio_url"`
}

func (q *Queries) SaveFreelancerProfile(ctx context.Context, arg SaveFreelancerProfileParams) error {
	_, err := q.db.ExecContext(ctx, saveFreelancerProfile,
		arg.UserID,
		arg.DisplayName,
		arg.Skills,
		arg.Rate,
		arg.Description,
		arg.PortfolioUrl,
	)
	return err
}
