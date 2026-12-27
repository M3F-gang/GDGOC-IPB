-- +goose NO TRANSACTION
-- +goose Up
CREATE TABLE google_accounts (
 subject VARCHAR(255) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
 user_id BIGINT NOT NULL UNIQUE,
 FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- +goose Down
DROP TABLE google_accounts;
