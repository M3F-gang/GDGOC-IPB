-- +goose Up
CREATE TABLE dispute_summaries (
 id BIGSERIAL PRIMARY KEY, dispute_id BIGINT NOT NULL REFERENCES project_disputes,
 agreement_id BIGINT NOT NULL REFERENCES project_agreements, report JSONB NOT NULL,
 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
-- +goose Down
DROP TABLE dispute_summaries;
