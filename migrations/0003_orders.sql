-- Store only hashes of the Stripe identifiers and bearer keys. All times are Unix seconds.
CREATE TABLE orders (
  id TEXT PRIMARY KEY,
  session_hash TEXT NOT NULL UNIQUE,
  payment_hash TEXT NOT NULL UNIQUE,
  state TEXT NOT NULL CHECK(state IN ('paid','refunded','disputed')),
  paid_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  key_hash TEXT UNIQUE,
  mail_hash TEXT UNIQUE,
  buyer_email TEXT,
  mail_state TEXT NOT NULL CHECK(mail_state IN ('pending','sending','sent','failed','stopped')),
  attempts INTEGER NOT NULL DEFAULT 0,
  retry_at INTEGER NOT NULL DEFAULT 0,
  sent_at INTEGER,
  opened_at INTEGER
);
CREATE INDEX orders_due ON orders(mail_state,retry_at);
CREATE INDEX orders_paid ON orders(paid_at);
-- Stripe can deliver a reversal before the matching checkout, or retry old events.
CREATE TABLE payment_holds (
  payment_hash TEXT PRIMARY KEY,
  state TEXT NOT NULL CHECK(state IN ('refunded','disputed','cleared')),
  changed_at INTEGER NOT NULL,
  terminal INTEGER NOT NULL
);
