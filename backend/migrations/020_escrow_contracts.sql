-- +goose Up
CREATE TABLE escrow_contracts (
 chain_id BIGINT NOT NULL CHECK(chain_id IN (84532,80002)), address TEXT NOT NULL,
 token TEXT NOT NULL, mediator TEXT NOT NULL, version SMALLINT NOT NULL DEFAULT 2,
 deployment_block BIGINT NOT NULL, enabled BOOLEAN NOT NULL DEFAULT TRUE,
 PRIMARY KEY(chain_id,address)
);
CREATE UNIQUE INDEX active_deployment ON escrow_contracts(chain_id) WHERE enabled AND version=2;
-- +goose Down
DROP TABLE escrow_contracts;
