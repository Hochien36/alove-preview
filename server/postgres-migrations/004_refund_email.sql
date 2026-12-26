CREATE TABLE refund_email_outbox (
 refund_id TEXT PRIMARY KEY REFERENCES refund_requests(id),
 to_email TEXT NOT NULL,
 from_email TEXT NOT NULL,
 created_at BIGINT NOT NULL,
 next_attempt_at BIGINT NOT NULL,
 attempts BIGINT NOT NULL DEFAULT 0,
 lease_until BIGINT NOT NULL DEFAULT 0,
 sent_at BIGINT,
 stopped_at BIGINT,
 rowid BIGINT GENERATED ALWAYS AS IDENTITY UNIQUE
);
CREATE INDEX refund_email_pending ON refund_email_outbox(next_attempt_at) WHERE sent_at IS NULL AND stopped_at IS NULL;
