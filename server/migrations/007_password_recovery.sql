CREATE TABLE password_recovery_requests(id TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id),status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','link_issued','resolved','rejected','expired')),created_at INTEGER NOT NULL,expires_at INTEGER NOT NULL,reviewed_by TEXT REFERENCES users(id),review_note TEXT,updated_at INTEGER NOT NULL);
CREATE INDEX recovery_requests_user ON password_recovery_requests(user_id,created_at);
CREATE TABLE password_reset_tokens(token_hash TEXT PRIMARY KEY,request_id TEXT NOT NULL UNIQUE REFERENCES password_recovery_requests(id),user_id TEXT NOT NULL REFERENCES users(id),expires_at INTEGER NOT NULL,created_at INTEGER NOT NULL,used_at INTEGER,revoked_at INTEGER);
CREATE INDEX recovery_tokens_user ON password_reset_tokens(user_id);
CREATE UNIQUE INDEX one_open_recovery_request ON password_recovery_requests(user_id) WHERE status IN ('pending','link_issued');
