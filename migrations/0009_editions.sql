-- Edition day is UTC to match the anonymous event ledger. Public HTML only
-- receives the publication number, timestamp and fixed content choices.
CREATE TABLE editions (
  number INTEGER PRIMARY KEY CHECK(number BETWEEN 1 AND 100),
  day TEXT NOT NULL UNIQUE,
  slug TEXT NOT NULL CHECK(length(slug) BETWEEN 1 AND 60),
  audience TEXT NOT NULL CHECK(audience IN ('students','founders','engineers','investors','consulting')),
  route TEXT NOT NULL CHECK(route IN ('example','matrix','plans')),
  published INTEGER NOT NULL DEFAULT(unixepoch()),
  basis TEXT NOT NULL,
  UNIQUE(slug,audience)
);
