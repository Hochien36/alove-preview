CREATE TABLE refund_email_outbox (
 refund_id TEXT PRIMARY KEY REFERENCES refund_requests(id),
 to_email TEXT NOT NULL,
 from_email TEXT NOT NULL,
 created_at INTEGER NOT NULL,
 next_attempt_at INTEGER NOT NULL,
 attempts INTEGER NOT NULL DEFAULT 0,
 lease_until INTEGER NOT NULL DEFAULT 0,
 sent_at INTEGER,
 stopped_at INTEGER
);
CREATE INDEX refund_email_pending ON refund_email_outbox(next_attempt_at) WHERE sent_at IS NULL AND stopped_at IS NULL;
