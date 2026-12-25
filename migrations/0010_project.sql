-- Separate product ledger. Existing catalog entitlements and amounts stay unchanged.
CREATE TABLE IF NOT EXISTS project_quotes(
  id TEXT PRIMARY KEY, created INTEGER NOT NULL DEFAULT(unixepoch()),
  source TEXT NOT NULL, started INTEGER, snapshot TEXT,
  CHECK (snapshot IS NULL OR json_valid(snapshot))
);
CREATE INDEX IF NOT EXISTS project_quote_time ON project_quotes(created);
CREATE TABLE IF NOT EXISTS project_orders(
  id TEXT PRIMARY KEY, session_hash TEXT NOT NULL UNIQUE, payment_hash TEXT NOT NULL UNIQUE,
  quote_id TEXT UNIQUE, source TEXT NOT NULL, amount_cents INTEGER NOT NULL CHECK(amount_cents=19900),
  state TEXT NOT NULL CHECK(state IN ('paid','refunded','disputed')),
  paid_at INTEGER NOT NULL, expires_at INTEGER NOT NULL,
  generated_at INTEGER, opened_at INTEGER, snapshot TEXT CHECK(snapshot IS NULL OR json_valid(snapshot)),
  browser_hash TEXT UNIQUE, email_digest TEXT, destination TEXT,
  mail_state TEXT NOT NULL CHECK(mail_state IN ('pending','sending','sent','failed','stopped')),
  attempts INTEGER NOT NULL DEFAULT 0, retry_at INTEGER NOT NULL DEFAULT 0, sent_at INTEGER,
  recovered_at INTEGER, recoveries INTEGER NOT NULL DEFAULT 0, recovery_day TEXT,
  refunded_cents INTEGER NOT NULL DEFAULT 0 CHECK(refunded_cents BETWEEN 0 AND 19900)
);
CREATE INDEX IF NOT EXISTS project_due ON project_orders(mail_state,retry_at);
CREATE INDEX IF NOT EXISTS project_expiry ON project_orders(expires_at);
CREATE TABLE IF NOT EXISTS project_keys(
  digest TEXT PRIMARY KEY, order_id TEXT NOT NULL REFERENCES project_orders(id),
  created INTEGER NOT NULL DEFAULT(unixepoch())
);
CREATE INDEX IF NOT EXISTS project_owners ON project_keys(order_id);
-- Possible refunds/disputes can precede the purchase webhook.
CREATE TABLE IF NOT EXISTS project_holds(
  payment_hash TEXT PRIMARY KEY, refunded INTEGER NOT NULL DEFAULT 0,
  disputed INTEGER NOT NULL DEFAULT 0, changed INTEGER NOT NULL DEFAULT 0, terminal INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS project_limits(
  day TEXT NOT NULL, kind TEXT NOT NULL, used INTEGER NOT NULL DEFAULT 0, PRIMARY KEY(day,kind)
);
