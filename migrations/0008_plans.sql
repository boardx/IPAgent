-- Existing orders belong to the original dual-topic package. A versioned
-- entitlement survives product renames, link rotation and pricing changes.
ALTER TABLE orders ADD COLUMN plan TEXT NOT NULL DEFAULT 'scout90_v1'
  CHECK (plan IN ('scout90_v1','battery30_v1','torque30_v1','sheet7_v1'));
ALTER TABLE orders ADD COLUMN amount_cents INTEGER NOT NULL DEFAULT 250000
  CHECK (amount_cents = CASE plan WHEN 'scout90_v1' THEN 250000
    WHEN 'sheet7_v1' THEN 4900 ELSE 49000 END);
-- Freeze the purchased public records when the buyer confirms a selection.
-- Never store user notes or searches. Remove these records on full refund or expiry.
ALTER TABLE orders ADD COLUMN sheet_snapshot TEXT
  CHECK (sheet_snapshot IS NULL OR (plan = 'sheet7_v1' AND json_valid(sheet_snapshot)));
CREATE INDEX orders_plan_paid ON orders(plan,paid_at);
CREATE INDEX orders_key ON orders(key_hash) WHERE key_hash IS NOT NULL;
CREATE INDEX orders_mail ON orders(mail_hash) WHERE mail_hash IS NOT NULL;
