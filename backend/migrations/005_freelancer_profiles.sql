-- +goose NO TRANSACTION
-- +goose Up
CREATE TABLE freelancer_profiles (
 user_id BIGINT PRIMARY KEY,
 display_name VARCHAR(32) NOT NULL,
 skills VARCHAR(160) NOT NULL,
 rate INT UNSIGNED NOT NULL CHECK (rate > 0),
 description VARCHAR(1000) NOT NULL,
 portfolio_url VARCHAR(2048) NOT NULL,
 FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- +goose Down
DROP TABLE freelancer_profiles;
