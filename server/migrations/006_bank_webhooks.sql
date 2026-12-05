CREATE TABLE bank_events(
 id TEXT PRIMARY KEY,
 provider TEXT NOT NULL,
 provider_event_id TEXT NOT NULL,
 receipt_key TEXT UNIQUE,
 bank_reference TEXT NOT NULL,
 gateway TEXT NOT NULL,
 account_number TEXT NOT NULL,
 direction TEXT NOT NULL,
 amount INTEGER NOT NULL CHECK(amount>=0),
 content TEXT NOT NULL,
 payload_hash TEXT NOT NULL,
 order_id TEXT REFERENCES orders(id),
 outcome TEXT NOT NULL CHECK(outcome IN ('ignored','unmatched','confirmed','needs_reconciliation','duplicate')),
 note TEXT NOT NULL,
 created_at INTEGER NOT NULL,
 UNIQUE(provider,provider_event_id)
);
CREATE INDEX bank_events_outcome ON bank_events(outcome,created_at);
CREATE INDEX bank_events_order ON bank_events(order_id);
