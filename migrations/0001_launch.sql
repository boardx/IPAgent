CREATE TABLE catalog (
  id TEXT PRIMARY KEY, doc TEXT NOT NULL CHECK(json_valid(doc)),
  changed TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE topics (
  term TEXT, id TEXT NOT NULL REFERENCES catalog(id), PRIMARY KEY(term, id)
);
CREATE INDEX by_record ON topics(id);
CREATE TABLE syncs (
  term TEXT PRIMARY KEY, checked TEXT, count INTEGER NOT NULL DEFAULT 0,
  attempted TEXT, failure TEXT
);
CREATE TABLE pilots (
  token_hash TEXT PRIMARY KEY, email TEXT NOT NULL, plan TEXT NOT NULL,
  language TEXT NOT NULL, created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX by_created ON pilots(created);
CREATE TABLE events (
  day TEXT, event TEXT, total INTEGER NOT NULL, PRIMARY KEY(day,event)
);
