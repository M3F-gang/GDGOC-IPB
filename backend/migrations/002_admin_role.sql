-- +goose NO TRANSACTION
-- +goose Up
ALTER TABLE users DROP CHECK users_chk_1;
ALTER TABLE users ADD CONSTRAINT users_role_check CHECK (role IN ('Admin','Freelancer','Pelanggan biasa'));
-- +goose Down
ALTER TABLE users DROP CHECK users_role_check;
ALTER TABLE users ADD CONSTRAINT users_chk_1 CHECK (role IN ('Freelancer','Pelanggan biasa'));
