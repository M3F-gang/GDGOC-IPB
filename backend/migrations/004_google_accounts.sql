-- +goose Up
CREATE TABLE google_accounts (
  subject VARCHAR(255) PRIMARY KEY,
  user_id BIGINT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE
);

-- +goose Down
DROP TABLE IF EXISTS google_accounts;
