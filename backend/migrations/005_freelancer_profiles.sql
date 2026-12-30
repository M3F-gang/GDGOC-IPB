-- +goose Up
CREATE TABLE freelancer_profiles (
  user_id BIGINT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  display_name VARCHAR(32) NOT NULL,
  skills VARCHAR(160) NOT NULL,
  rate BIGINT NOT NULL CHECK (rate > 0),
  description VARCHAR(1000) NOT NULL,
  portfolio_url VARCHAR(2048) NOT NULL
);

-- +goose Down
DROP TABLE IF EXISTS freelancer_profiles;
