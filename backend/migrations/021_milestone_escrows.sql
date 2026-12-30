-- +goose Up
CREATE TABLE milestone_escrows (
 milestone_id BIGINT PRIMARY KEY REFERENCES project_milestones ON DELETE RESTRICT,
 agreement_id BIGINT NOT NULL REFERENCES project_agreements,
 chain_id BIGINT NOT NULL, contract TEXT NOT NULL,
 escrow_id TEXT NOT NULL UNIQUE, agreement_hash TEXT NOT NULL,
 client TEXT NOT NULL, freelancer TEXT NOT NULL, units BIGINT NOT NULL CHECK(units>0),
 state TEXT NOT NULL DEFAULT 'prepared' CHECK(state IN ('prepared','funded','disputed','released','refunded')),
 decision TEXT NOT NULL DEFAULT '', outcome TEXT NOT NULL DEFAULT '', reason TEXT NOT NULL DEFAULT '', next_block BIGINT NOT NULL,
 FOREIGN KEY(chain_id,contract) REFERENCES escrow_contracts(chain_id,address)
);
CREATE TABLE escrow_transactions (
 chain_id BIGINT NOT NULL, tx_hash TEXT NOT NULL, log_index BIGINT NOT NULL,
 escrow_id TEXT NOT NULL REFERENCES milestone_escrows(escrow_id), action TEXT NOT NULL,
 sender TEXT NOT NULL, block_number BIGINT NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
 PRIMARY KEY(chain_id,tx_hash,log_index), UNIQUE(escrow_id,action)
);
-- +goose StatementBegin
CREATE FUNCTION invalidate_agreement() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE pid bigint;
BEGIN
 IF TG_TABLE_NAME='projects' THEN pid:=NEW.id;
 ELSIF TG_OP='DELETE' THEN pid:=OLD.project_id;
 ELSE pid:=NEW.project_id;
 END IF;
 UPDATE project_agreements SET state='superseded' WHERE project_id=pid AND state IN ('active','pending');
 RETURN NULL;
END $$;
-- +goose StatementEnd
CREATE TRIGGER agreement_changed AFTER UPDATE OF scope,deadline,budget,revision_quota,category ON projects FOR EACH ROW EXECUTE FUNCTION invalidate_agreement();
CREATE TRIGGER terms_changed AFTER INSERT OR DELETE OR UPDATE OF title,deliverable,criteria,amount,due_date ON project_milestones FOR EACH ROW EXECUTE FUNCTION invalidate_agreement();
-- +goose Down
DROP TRIGGER agreement_changed ON projects;
DROP TRIGGER terms_changed ON project_milestones;
DROP FUNCTION invalidate_agreement();
DROP TABLE escrow_transactions,milestone_escrows;
