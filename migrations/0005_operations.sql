-- Independent cloud scheduler. The commerce path does not depend on these tables.
CREATE TABLE ops_runs(
  job TEXT NOT NULL, slot TEXT NOT NULL, started INTEGER NOT NULL DEFAULT (unixepoch()),
  finished INTEGER, result TEXT, PRIMARY KEY(job,slot)
);
CREATE TABLE ops_alerts(
  id TEXT PRIMARY KEY, status TEXT NOT NULL CHECK(status IN ('sending','sent','failed')),
  attempts INTEGER NOT NULL, updated INTEGER NOT NULL
);
CREATE TABLE ops_prospects(
  domain TEXT PRIMARY KEY COLLATE NOCASE, cohort TEXT NOT NULL, status TEXT NOT NULL
    CHECK(status IN ('blocked','unsuitable','ready','unconfirmed','confirmed')),
  reply TEXT NOT NULL DEFAULT 'none' CHECK(reply IN ('none','auto','human','declined','opt_out')),
  day TEXT NOT NULL, reason TEXT, updated INTEGER NOT NULL DEFAULT (unixepoch())
);
-- Synthetic examples for the offline quota and receipt tests.
INSERT INTO ops_prospects(domain,cohort,status,reply,day) VALUES
  ('fixture-01.example', 'original', 'confirmed', 'auto', '2026-12-24'),
  ('fixture-02.example', 'original', 'unsuitable', 'none', '2026-12-24'),
  ('fixture-03.example', 'original', 'confirmed', 'none', '2026-12-24'),
  ('fixture-04.example', 'original', 'blocked', 'none', '2026-12-24'),
  ('fixture-05.example', 'original', 'unconfirmed', 'none', '2026-12-24'),
  ('fixture-06.example', 'original', 'unsuitable', 'none', '2026-12-24'),
  ('fixture-07.example', 'original', 'confirmed', 'auto', '2026-12-24'),
  ('fixture-08.example', 'new', 'unsuitable', 'none', '2026-12-24'),
  ('fixture-09.example', 'new', 'confirmed', 'auto', '2026-12-24'),
  ('fixture-10.example', 'new', 'confirmed', 'none', '2026-12-24'),
  ('fixture-11.example', 'new', 'unconfirmed', 'none', '2026-12-24'),
  ('fixture-12.example', 'new', 'confirmed', 'none', '2026-12-24'),
  ('fixture-13.example', 'us', 'confirmed', 'none', '2026-12-24'),
  ('fixture-14.example', 'us', 'unconfirmed', 'none', '2026-12-24');
-- Cohort cap and opt-outs are enforced again on the final claim.
CREATE TABLE ops_sessions(
  domain TEXT NOT NULL REFERENCES ops_prospects(domain),
  phase TEXT NOT NULL CHECK(phase IN ('inspect','outreach')),
  started INTEGER NOT NULL DEFAULT (unixepoch()), ended INTEGER, result TEXT,
  PRIMARY KEY(domain,phase)
);
CREATE TABLE ops_guard(
  id INTEGER PRIMARY KEY CHECK(id=1), outreach INTEGER NOT NULL DEFAULT 0,
  first_paid INTEGER, last_tick INTEGER, quota_checked INTEGER, used_seconds INTEGER,
  active_sessions INTEGER, quota_state TEXT, updated INTEGER
);
INSERT INTO ops_guard(id) VALUES(1);
CREATE TABLE ops_observations(
  day TEXT PRIMARY KEY, data TEXT NOT NULL CHECK(json_valid(data)), updated INTEGER NOT NULL
);
CREATE TABLE ops_signals(
  kind TEXT NOT NULL, external_id TEXT NOT NULL, first_day TEXT NOT NULL, last_day TEXT NOT NULL,
  ends TEXT NOT NULL, data TEXT NOT NULL CHECK(json_valid(data)), PRIMARY KEY(kind,external_id)
);
