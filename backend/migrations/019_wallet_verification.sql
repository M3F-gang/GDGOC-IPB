-- +goose Up
ALTER TABLE users ADD COLUMN wallet_verified_at TIMESTAMPTZ;
CREATE UNIQUE INDEX verified_wallet ON users (LOWER(wallet_address)) WHERE wallet_verified_at IS NOT NULL;
CREATE TABLE wallet_challenges (
 user_id BIGINT PRIMARY KEY REFERENCES users ON DELETE CASCADE,
 address TEXT NOT NULL, message TEXT NOT NULL, session_digest BYTEA NOT NULL,
 expires_at TIMESTAMPTZ NOT NULL
);
-- +goose Down
DROP TABLE wallet_challenges;
ALTER TABLE users DROP COLUMN wallet_verified_at;
